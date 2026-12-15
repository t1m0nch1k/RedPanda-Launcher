use futures::stream::{self, StreamExt};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::io::{self, Read, Seek};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;
use tauri::{AppHandle, Emitter};

use crate::instances::publish_instance;

#[derive(Debug, Deserialize)]
struct MrpackManifest {
    game: String,
    #[serde(rename = "formatVersion")]
    pub format_version: u32,
    pub name: String,
    pub dependencies: HashMap<String, String>,
    pub files: Vec<MrpackFile>,
}

#[derive(Debug, Deserialize)]
struct MrpackFile {
    #[serde(default)]
    env: HashMap<String, String>,
    pub path: String,
    pub downloads: Vec<String>,
    #[serde(default)]
    pub hashes: HashMap<String, String>,
}

const MAX_ARCHIVE_FILES: usize = 10_000;
const MAX_ARCHIVE_UNCOMPRESSED_BYTES: u64 = 8 * 1024 * 1024 * 1024;
const MAX_ARCHIVE_FILE_BYTES: u64 = 1024 * 1024 * 1024;
const MAX_IMPORT_CONCURRENT_DOWNLOADS: usize = 4;

fn mrpack_loader(dependencies: &HashMap<String, String>) -> Result<(String, String), String> {
    let loaders = [
        ("fabric-loader", "Fabric"),
        ("forge", "Forge"),
        // Older RedPanda exports used these two aliases. Accepting them keeps
        // existing exported packs importable without changing the canonical
        // Modrinth dependency keys.
        ("forge-loader", "Forge"),
        ("neoforge", "NeoForge"),
        ("neoforge-loader", "NeoForge"),
        ("quilt-loader", "Quilt"),
    ];
    let mut resolved = Vec::new();
    for (key, loader_type) in loaders {
        if let Some(version) = dependencies.get(key) {
            resolved.push((loader_type, version.as_str(), key));
        }
    }

    let Some((loader_type, loader_version, _)) = resolved.first() else {
        return Ok(("Vanilla".to_string(), String::new()));
    };
    if resolved
        .iter()
        .any(|(type_name, version, _)| type_name != loader_type || version != loader_version)
    {
        return Err("В modrinth.index.json указаны конфликтующие загрузчики".to_string());
    }
    Ok(((*loader_type).to_string(), (*loader_version).to_string()))
}

pub(crate) fn validate_archive<R: Read + Seek>(
    archive: &mut zip::ZipArchive<R>,
) -> Result<(), String> {
    if archive.len() > MAX_ARCHIVE_FILES {
        return Err("Архив содержит слишком много файлов".to_string());
    }
    let mut total_size = 0u64;
    for index in 0..archive.len() {
        let file = archive
            .by_index(index)
            .map_err(|e| format!("Не удалось проверить архив: {e}"))?;
        total_size = total_size
            .checked_add(file.size())
            .ok_or_else(|| "Размер архива переполнен".to_string())?;
        if file.size() > MAX_ARCHIVE_FILE_BYTES {
            return Err(format!("Файл в архиве слишком большой: {}", file.name()));
        }
        if total_size > MAX_ARCHIVE_UNCOMPRESSED_BYTES {
            return Err("Распакованный размер архива превышает допустимый лимит".to_string());
        }
        if file.name().len() > 512 {
            return Err("Архив содержит слишком длинное имя файла".to_string());
        }
        if file.compressed_size() > 0 && file.size() / file.compressed_size() > 1_000 {
            return Err(format!(
                "Архив содержит подозрительно сжатый файл: {}",
                file.name()
            ));
        }
    }
    Ok(())
}

#[derive(Clone, Serialize)]
struct ImportProgress {
    total: usize,
    current: usize,
    message: String,
}

fn default_required() -> bool {
    true
}

fn extract_layer<R: Read + Seek>(
    archive: &mut zip::ZipArchive<R>,
    destination: &std::path::Path,
    prefix: &str,
) -> Result<(), String> {
    if prefix.trim().is_empty() {
        return Err("Пустое имя папки overrides".into());
    }
    crate::security::safe_join(destination, prefix)?;
    for index in 0..archive.len() {
        let mut file = archive.by_index(index).map_err(|e| e.to_string())?;
        let path = file.enclosed_name().ok_or("Некорректный путь в модпаке")?;
        let Ok(relative) = path.strip_prefix(prefix) else {
            continue;
        };
        if relative.as_os_str().is_empty() {
            continue;
        }
        let target = crate::security::safe_join(destination, &relative.to_string_lossy())?;
        if file.is_dir() {
            fs::create_dir_all(target).map_err(|e| e.to_string())?;
        } else {
            if let Some(parent) = target.parent() {
                fs::create_dir_all(parent).map_err(|e| e.to_string())?;
            }
            let mut output = fs::File::create(target).map_err(|e| e.to_string())?;
            io::copy(&mut file, &mut output).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn import_mrpack(app: AppHandle, path: String) -> Result<(), String> {
    log::info!("Starting import of .mrpack from {}", path);

    // 1. Read ZIP
    let file = fs::File::open(&path).map_err(|e| format!("Failed to open .mrpack: {}", e))?;
    let mut archive =
        zip::ZipArchive::new(file).map_err(|e| format!("Failed to read .mrpack: {}", e))?;
    validate_archive(&mut archive)?;

    // 2. Read modrinth.index.json
    let index_str = {
        let mut index_file = archive
            .by_name("modrinth.index.json")
            .map_err(|e| format!("Invalid .mrpack (missing modrinth.index.json): {}", e))?;
        if index_file.size() > 2 * 1024 * 1024 {
            return Err("modrinth.index.json слишком большой".to_string());
        }
        let mut contents = String::new();
        std::io::Read::read_to_string(&mut index_file, &mut contents).map_err(|e| e.to_string())?;
        contents
    };

    let mut manifest: MrpackManifest = serde_json::from_str(&index_str)
        .map_err(|e| format!("Invalid modrinth.index.json: {}", e))?;

    if manifest.game != "minecraft" {
        return Err("Этот модпак предназначен для другой игры".into());
    }
    let optional = manifest
        .files
        .iter()
        .filter(|file| file.env.get("client").is_some_and(|v| v == "optional"))
        .count();
    let include_optional = if optional > 0 {
        use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};
        app.dialog()
            .message(format!(
                "Установить дополнительные клиентские файлы ({optional})?"
            ))
            .buttons(MessageDialogButtons::YesNo)
            .blocking_show()
    } else {
        false
    };
    manifest
        .files
        .retain(|file| match file.env.get("client").map(String::as_str) {
            Some("unsupported") => false,
            Some("optional") => include_optional,
            _ => true,
        });
    if manifest.format_version != 1 {
        return Err(format!(
            "Unsupported formatVersion: {}",
            manifest.format_version
        ));
    }

    let mc_version = manifest
        .dependencies
        .get("minecraft")
        .ok_or("No minecraft version in dependencies")?
        .clone();

    let (loader_type, loader_version) = mrpack_loader(&manifest.dependencies)?;

    let _ = app.emit(
        "mrpack-progress",
        ImportProgress {
            total: 100,
            current: 0,
            message: format!("Создание сборки {}...", manifest.name),
        },
    );

    // 3. Create Instance
    let data_dir = crate::security::launcher_data_dir()?;
    fs::create_dir_all(&data_dir).map_err(|e| e.to_string())?;
    let staging = tempfile::Builder::new()
        .prefix("redpanda-import-")
        .tempdir_in(data_dir)
        .map_err(|e| format!("Не удалось создать staging-каталог: {e}"))?;
    let instance_dir = staging.path().to_path_buf();

    // 5. Download mods
    let client = crate::downloads::trusted_download_client("RedPandaLauncher/1.0.0")?;
    let total_files = manifest.files.len();
    let downloaded = Arc::new(AtomicUsize::new(0));

    let _ = app.emit(
        "mrpack-progress",
        ImportProgress {
            total: total_files,
            current: 0,
            message: format!("Скачивание модов (0/{})", total_files),
        },
    );

    // Downloads are streamed directly into staging, so bounded concurrency does
    // not multiply the response-body memory footprint.
    let mut stream = stream::iter(manifest.files)
        .map(|file_meta| {
            let client = client.clone();
            let instance_dir = instance_dir.clone();
            let app = app.clone();
            let downloaded = downloaded.clone();
            let total = total_files;

            async move {
                let file_path = file_meta.path.clone();
                let result = async {
                    let target_path = crate::security::safe_join(&instance_dir, &file_meta.path)
                        .map_err(|error| {
                            format!("Некорректный путь {}: {error}", file_meta.path)
                        })?;
                    let mut failure = format!("Для {file_path} нет доверенного адреса загрузки");
                    for url in file_meta
                        .downloads
                        .iter()
                        .filter(|url| crate::modrinth::is_trusted_download_url(url))
                    {
                        match crate::downloads::download_to_file_with_hashes(
                            &client,
                            url,
                            &target_path,
                            &file_meta.hashes,
                        )
                        .await
                        {
                            Ok(_) => return Ok(()),
                            Err(error) => failure = format!("{file_path}: {error}"),
                        }
                    }
                    Err(failure)
                }
                .await;

                let curr = downloaded.fetch_add(1, Ordering::SeqCst) + 1;
                let _ = app.emit(
                    "mrpack-progress",
                    ImportProgress {
                        total,
                        current: curr,
                        message: format!("Скачивание модов ({}/{})", curr, total),
                    },
                );

                result
            }
        })
        .buffer_unordered(MAX_IMPORT_CONCURRENT_DOWNLOADS);

    let mut failed_files = Vec::new();
    while let Some(result) = stream.next().await {
        if let Err(error) = result {
            log::error!("{error}");
            failed_files.push(error);
        }
    }

    if !failed_files.is_empty() {
        return Err(format!(
            "Не удалось импортировать {} файлов: {}",
            failed_files.len(),
            failed_files
                .iter()
                .take(10)
                .cloned()
                .collect::<Vec<_>>()
                .join(", ")
        ));
    }

    extract_layer(&mut archive, &instance_dir, "overrides")?;
    extract_layer(&mut archive, &instance_dir, "client-overrides")?;
    let instance = publish_instance(
        &app,
        manifest.name,
        mc_version,
        loader_type,
        loader_version,
        Some(staging.path()),
    )?;
    let _ = app.emit("modpack-imported", &instance.id);

    log::info!("Import of .mrpack completed successfully!");
    let _ = app.emit(
        "mrpack-progress",
        ImportProgress {
            total: 100,
            current: 100,
            message: "Готово!".to_string(),
        },
    );
    Ok(())
}

use crate::curseforge::get_curseforge_api_key;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CurseForgeManifest {
    manifest_type: String,
    manifest_version: u32,
    overrides: Option<String>,
    pub minecraft: CurseForgeMinecraft,
    pub name: String,
    pub files: Vec<CurseForgeFileReq>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CurseForgeMinecraft {
    pub version: String,
    #[serde(default)]
    pub mod_loaders: Vec<CurseForgeModLoader>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CurseForgeModLoader {
    pub id: String,
    #[serde(default)]
    pub primary: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CurseForgeFileReq {
    #[serde(rename = "projectID", alias = "projectId")]
    pub project_id: u32,
    #[serde(rename = "fileID", alias = "fileId")]
    pub file_id: u32,
    #[serde(default = "default_required")]
    pub required: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CurseForgeFileResponse {
    pub data: CurseForgeFileData,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CurseForgeFileData {
    pub download_url: Option<String>,
    pub file_name: String,
    #[serde(default)]
    pub hashes: Option<Vec<crate::curseforge::CurseForgeHash>>,
}

#[tauri::command]
pub async fn import_curseforge_pack(app: AppHandle, path: String) -> Result<(), String> {
    log::info!("Starting import of CurseForge pack from {}", path);

    // 1. Read ZIP
    let file = fs::File::open(&path).map_err(|e| format!("Failed to open pack: {}", e))?;
    let mut archive =
        zip::ZipArchive::new(file).map_err(|e| format!("Failed to read pack: {}", e))?;
    validate_archive(&mut archive)?;

    // 2. Read manifest.json
    let manifest_str = {
        let mut manifest_file = archive
            .by_name("manifest.json")
            .map_err(|e| format!("Invalid pack (missing manifest.json): {}", e))?;
        if manifest_file.size() > 2 * 1024 * 1024 {
            return Err("manifest.json слишком большой".to_string());
        }
        let mut contents = String::new();
        std::io::Read::read_to_string(&mut manifest_file, &mut contents)
            .map_err(|e| e.to_string())?;
        contents
    };

    let manifest: CurseForgeManifest =
        serde_json::from_str(&manifest_str).map_err(|e| format!("Invalid manifest.json: {}", e))?;

    if manifest.manifest_type != "minecraftModpack" || manifest.manifest_version != 1 {
        return Err("Неподдерживаемый тип или версия манифеста CurseForge".into());
    }
    let mc_version = manifest.minecraft.version;

    let loaders = &manifest.minecraft.mod_loaders;
    let primary = loaders
        .iter()
        .filter(|loader| loader.primary)
        .collect::<Vec<_>>();
    let selected = match (loaders.as_slice(), primary.as_slice()) {
        ([], _) => None,
        ([only], _) => Some(only),
        (_, [one]) => Some(*one),
        _ => return Err("Не удалось однозначно выбрать загрузчик CurseForge".into()),
    };
    let (loader_type, loader_version) = if let Some(loader) = selected {
        let (key, value) = loader
            .id
            .split_once('-')
            .ok_or("Некорректный загрузчик CurseForge")?;
        let kind = match key {
            "fabric" => "Fabric",
            "forge" => "Forge",
            "quilt" => "Quilt",
            "neoforge" => "NeoForge",
            _ => return Err(format!("Неизвестный загрузчик {key}")),
        };
        let version = match value {
            "recommended" | "latest" => {
                crate::versions::get_loader_versions(kind.into(), mc_version.clone())
                    .await?
                    .into_iter()
                    .find(|v| value == "latest" || !v.contains("beta"))
                    .ok_or("Нет совместимого загрузчика")?
            }
            "" => return Err("Отсутствует версия загрузчика".into()),
            version => version.to_string(),
        };
        (kind.to_string(), version)
    } else {
        ("Vanilla".into(), String::new())
    };

    let _ = app.emit(
        "mrpack-progress",
        ImportProgress {
            total: 100,
            current: 0,
            message: format!("Создание сборки {}...", manifest.name),
        },
    );

    // 3. Create Instance
    let data_dir = crate::security::launcher_data_dir()?;
    fs::create_dir_all(&data_dir).map_err(|e| e.to_string())?;
    let staging = tempfile::Builder::new()
        .prefix("redpanda-import-")
        .tempdir_in(data_dir)
        .map_err(|e| format!("Не удалось создать staging-каталог: {e}"))?;
    let instance_dir = staging.path().to_path_buf();

    extract_layer(
        &mut archive,
        &instance_dir,
        manifest.overrides.as_deref().unwrap_or("overrides"),
    )?;

    // 5. Download mods
    let client = crate::downloads::trusted_download_client("RedPandaLauncher/1.0.0")?;

    let total_files = manifest.files.len();
    let downloaded = Arc::new(AtomicUsize::new(0));

    let _ = app.emit(
        "mrpack-progress",
        ImportProgress {
            total: total_files,
            current: 0,
            message: format!("Скачивание модов (0/{})", total_files),
        },
    );

    let mut stream = stream::iter(manifest.files)
        .map(|file_meta| {
            let client = client.clone();
            let instance_dir = instance_dir.clone();
            let app = app.clone();
            let downloaded = downloaded.clone();
            let total = total_files;

            async move {
                let result = async {
                    if !file_meta.required {
                        return Ok(());
                    }

                    let api_url = format!(
                        "https://api.curseforge.com/v1/mods/{}/files/{}",
                        file_meta.project_id, file_meta.file_id
                    );
                    let api_key = get_curseforge_api_key(&app);
                    let response = client
                        .get(&api_url)
                        .header("x-api-key", &api_key)
                        .send()
                        .await
                        .map_err(|error| {
                            format!(
                                "{}:{}: ошибка запроса метаданных: {error}",
                                file_meta.project_id, file_meta.file_id
                            )
                        })?;
                    if !response.status().is_success() {
                        return Err(format!(
                            "{}:{}: CurseForge API вернул HTTP {}",
                            file_meta.project_id,
                            file_meta.file_id,
                            response.status()
                        ));
                    }
                    let info = response
                        .json::<CurseForgeFileResponse>()
                        .await
                        .map_err(|error| {
                            format!(
                                "{}:{}: некорректный ответ CurseForge: {error}",
                                file_meta.project_id, file_meta.file_id
                            )
                        })?
                        .data;
                    let expected_sha1 = info
                        .hashes
                        .as_ref()
                        .and_then(|hashes| {
                            hashes
                                .iter()
                                .find(|hash| hash.algo == crate::curseforge::HASH_ALGO_SHA1)
                                .map(|hash| hash.value.as_str())
                        })
                        .ok_or_else(|| format!("{}: отсутствует SHA-1 checksum", info.file_name))?;
                    let clean_filename = crate::security::sanitize_filename(&info.file_name);
                    let mods_dir = instance_dir.join("mods");
                    let target_path = crate::security::safe_join(&mods_dir, &clean_filename)?;
                    let Some(download_url) = info.download_url.filter(|url| !url.is_empty()) else {
                        let manual = dirs::download_dir().ok_or("Не найдена папка загрузок")?.join(&clean_filename);
                        let instructions = format!("Скачайте {clean_filename} в папку загрузок и повторите импорт. https://www.curseforge.com/projects/{}/files/{}", file_meta.project_id, file_meta.file_id);
                        let bytes = fs::read(&manual).map_err(|_| instructions)?;
                        crate::downloads::verify_sha1(&bytes, expected_sha1)?;
                        fs::create_dir_all(&mods_dir).map_err(|error| error.to_string())?;
                        return fs::write(target_path, bytes).map_err(|error| error.to_string());
                    };
                    if !crate::curseforge::is_trusted_download_url(&download_url) {
                        return Err(format!("{}: недоверенный адрес загрузки", info.file_name));
                    }
                    crate::downloads::download_to_file_with_sha1(
                        &client,
                        &download_url,
                        &target_path,
                        expected_sha1,
                    )
                    .await
                    .map(|_| ())
                    .map_err(|error| format!("{}: {error}", info.file_name))
                }
                .await;

                let curr = downloaded.fetch_add(1, Ordering::SeqCst) + 1;
                let _ = app.emit(
                    "mrpack-progress",
                    ImportProgress {
                        total,
                        current: curr,
                        message: format!("Скачивание модов ({}/{})", curr, total),
                    },
                );

                result
            }
        })
        .buffer_unordered(MAX_IMPORT_CONCURRENT_DOWNLOADS);

    let mut failed_files = Vec::new();
    while let Some(result) = stream.next().await {
        if let Err(error) = result {
            log::error!("{error}");
            failed_files.push(error);
        }
    }

    if !failed_files.is_empty() {
        return Err(format!(
            "Не удалось импортировать {} файлов: {}",
            failed_files.len(),
            failed_files
                .iter()
                .take(10)
                .cloned()
                .collect::<Vec<_>>()
                .join(", ")
        ));
    }

    let instance = publish_instance(
        &app,
        manifest.name,
        mc_version,
        loader_type,
        loader_version,
        Some(staging.path()),
    )?;
    let _ = app.emit("modpack-imported", &instance.id);

    log::info!("Import of CurseForge pack completed successfully!");
    let _ = app.emit(
        "mrpack-progress",
        ImportProgress {
            total: 100,
            current: 100,
            message: "Готово!".to_string(),
        },
    );
    Ok(())
}

#[tauri::command]
pub async fn is_curseforge_pack(path: String) -> Result<bool, String> {
    let file = fs::File::open(&path).map_err(|e| e.to_string())?;
    let mut archive = match zip::ZipArchive::new(file) {
        Ok(a) => a,
        Err(_) => return Ok(false),
    };
    let is_ok = archive.by_name("manifest.json").is_ok();
    Ok(is_ok)
}

enum ArchiveFormat {
    Modrinth,
    CurseForge,
    Prism(std::path::PathBuf),
    Loose(std::path::PathBuf),
    ResourcePack,
    Shader,
}

fn identify_archive<R: Read + Seek>(archive: &zip::ZipArchive<R>) -> Result<ArchiveFormat, String> {
    let names = archive
        .file_names()
        .collect::<std::collections::HashSet<_>>();
    if names.contains("modrinth.index.json") {
        return Ok(ArchiveFormat::Modrinth);
    }
    if names.contains("manifest.json") {
        return Ok(ArchiveFormat::CurseForge);
    }
    for name in &names {
        if let Some(root) = name.strip_suffix("mmc-pack.json") {
            if names.contains(format!("{root}instance.cfg").as_str()) {
                return Ok(ArchiveFormat::Prism(root.into()));
            }
        }
    }
    let mut roots = std::collections::BTreeSet::new();
    for name in &names {
        let mut parts = name.split('/');
        match (parts.next(), parts.next()) {
            (Some("mods" | "config"), _) => {
                roots.insert(std::path::PathBuf::new());
            }
            (Some(folder), Some("mods" | "config")) if !folder.is_empty() => {
                roots.insert(folder.into());
            }
            _ => {}
        }
    }
    if roots.len() == 1 {
        return Ok(ArchiveFormat::Loose(roots.pop_first().unwrap()));
    }
    if names.contains("pack.mcmeta") {
        return Ok(ArchiveFormat::ResourcePack);
    }
    if names.iter().any(|name| name.starts_with("shaders/")) {
        return Ok(ArchiveFormat::Shader);
    }
    Err(
        "Не удалось определить формат ZIP. Проверьте наличие манифеста или папок mods и config."
            .into(),
    )
}

#[tauri::command]
pub async fn import_modpack_archive(app: AppHandle, path: String) -> Result<(), String> {
    let format = {
        let file = fs::File::open(&path).map_err(|e| e.to_string())?;
        let archive = zip::ZipArchive::new(file).map_err(|e| e.to_string())?;
        identify_archive(&archive)?
    };
    match format {
        ArchiveFormat::Modrinth => import_mrpack(app, path).await,
        ArchiveFormat::CurseForge => import_curseforge_pack(app, path).await,
        ArchiveFormat::Prism(root) => import_prism_pack(app, path, root).await,
        ArchiveFormat::Loose(_) => Err("SELECT_PACK_VERSION".into()),
        ArchiveFormat::ResourcePack => Err("RESOURCE_PACK".into()),
        ArchiveFormat::Shader => Err("SHADER_PACK".into()),
    }
}

#[tauri::command]
pub async fn import_loose_pack(
    app: AppHandle,
    path: String,
    name: String,
    game_version: String,
    loader_type: String,
    loader_version: String,
) -> Result<crate::instances::Instance, String> {
    let mut archive = zip::ZipArchive::new(fs::File::open(path).map_err(|e| e.to_string())?)
        .map_err(|e| e.to_string())?;
    validate_archive(&mut archive)?;
    let ArchiveFormat::Loose(root) = identify_archive(&archive)? else {
        return Err("Ожидался ZIP с папками mods или config".into());
    };
    let data = crate::security::launcher_data_dir()?;
    fs::create_dir_all(&data).map_err(|e| e.to_string())?;
    let staging = tempfile::tempdir_in(data).map_err(|e| e.to_string())?;
    for folder in [
        "mods",
        "config",
        "defaultconfigs",
        "kubejs",
        "scripts",
        "resourcepacks",
        "shaderpacks",
    ] {
        let prefix = root.join(folder);
        extract_layer(
            &mut archive,
            &staging.path().join(folder),
            &prefix.to_string_lossy(),
        )?;
    }
    let instance = publish_instance(
        &app,
        name,
        game_version,
        loader_type,
        loader_version,
        Some(staging.path()),
    )?;
    let _ = app.emit("modpack-imported", &instance.id);
    Ok(instance)
}

async fn import_prism_pack(
    app: AppHandle,
    path: String,
    root: std::path::PathBuf,
) -> Result<(), String> {
    #[derive(Deserialize)]
    struct Component {
        uid: String,
        version: String,
    }
    #[derive(Deserialize)]
    struct Pack {
        components: Vec<Component>,
    }

    let (name, version, loader, loader_version, staging) = {
        let mut archive = zip::ZipArchive::new(fs::File::open(&path).map_err(|e| e.to_string())?)
            .map_err(|e| e.to_string())?;
        validate_archive(&mut archive)?;
        let archive_name = |name: &str| root.join(name).to_string_lossy().replace('\\', "/");
        let pack: Pack = serde_json::from_reader(
            archive
                .by_name(&archive_name("mmc-pack.json"))
                .map_err(|e| e.to_string())?,
        )
        .map_err(|e| e.to_string())?;
        let mut config = String::new();
        archive
            .by_name(&archive_name("instance.cfg"))
            .map_err(|e| e.to_string())?
            .take(1024 * 1024)
            .read_to_string(&mut config)
            .map_err(|e| e.to_string())?;
        let name = config
            .lines()
            .find_map(|line| line.strip_prefix("name="))
            .filter(|name| !name.trim().is_empty())
            .unwrap_or("Prism Launcher")
            .to_string();
        let version = pack
            .components
            .iter()
            .find(|part| part.uid == "net.minecraft")
            .ok_or("В сборке Prism не указана версия Minecraft")?
            .version
            .clone();
        let mut loaders = pack.components.iter().filter_map(|part| {
            let loader = match part.uid.as_str() {
                "net.fabricmc.fabric-loader" => "Fabric",
                "org.quiltmc.quilt-loader" => "Quilt",
                "net.minecraftforge" => "Forge",
                "net.neoforged" => "NeoForge",
                _ => return None,
            };
            Some((loader.to_string(), part.version.clone()))
        });
        let (loader, loader_version) = loaders.next().unwrap_or(("Vanilla".into(), String::new()));
        if loaders.next().is_some() {
            return Err("В сборке Prism указано несколько загрузчиков".into());
        }
        let data_dir = crate::security::launcher_data_dir()?;
        fs::create_dir_all(&data_dir).map_err(|e| e.to_string())?;
        let staging = tempfile::tempdir_in(data_dir).map_err(|e| e.to_string())?;
        for index in 0..archive.len() {
            let mut file = archive.by_index(index).map_err(|e| e.to_string())?;
            let relative = file
                .enclosed_name()
                .ok_or("Некорректный путь в архиве Prism")?;
            let Ok(relative) = relative.strip_prefix(&root) else {
                continue;
            };
            let Some(relative) = relative
                .strip_prefix(".minecraft")
                .ok()
                .or_else(|| relative.strip_prefix("minecraft").ok())
            else {
                continue;
            };
            if relative.as_os_str().is_empty() || file.is_dir() {
                continue;
            }
            let target = crate::security::safe_join(staging.path(), &relative.to_string_lossy())?;
            if let Some(parent) = target.parent() {
                fs::create_dir_all(parent).map_err(|e| e.to_string())?;
            }
            let mut output = fs::OpenOptions::new()
                .write(true)
                .create_new(true)
                .open(target)
                .map_err(|e| e.to_string())?;
            std::io::copy(&mut file, &mut output).map_err(|e| e.to_string())?;
        }
        (name, version, loader, loader_version, staging)
    };
    let instance = publish_instance(
        &app,
        name,
        version,
        loader,
        loader_version,
        Some(staging.path()),
    )?;
    let _ = app.emit("modpack-imported", &instance.id);
    Ok(())
}

#[cfg(test)]
mod manifest_tests {
    use super::*;

    #[test]
    fn accepts_curseforge_export_and_legacy_id_fields() {
        for json in [
            r#"{"projectID":10,"fileID":20,"required":true}"#,
            r#"{"projectId":10,"fileId":20,"required":true}"#,
        ] {
            let file: CurseForgeFileReq = serde_json::from_str(json).unwrap();
            assert_eq!((file.project_id, file.file_id), (10, 20));
        }
    }
}

#[cfg(test)]
mod archive_tests {
    use super::*;
    use std::io::{Cursor, Write};

    fn archive(entries: &[(&str, &str)]) -> zip::ZipArchive<Cursor<Vec<u8>>> {
        let mut zip = zip::ZipWriter::new(Cursor::new(Vec::new()));
        for (name, value) in entries {
            zip.start_file(*name, zip::write::SimpleFileOptions::default())
                .unwrap();
            zip.write_all(value.as_bytes()).unwrap();
        }
        zip::ZipArchive::new(zip.finish().unwrap()).unwrap()
    }

    #[test]
    fn detects_nested_prism_and_loose_packs() {
        let prism = archive(&[
            ("Test/mmc-pack.json", "{}"),
            ("Test/instance.cfg", "name=Test"),
        ]);
        assert!(
            matches!(identify_archive(&prism), Ok(ArchiveFormat::Prism(root)) if root == std::path::Path::new("Test"))
        );
        let loose = archive(&[("Pack/mods/a.jar", ""), ("Pack/config/options", "")]);
        assert!(
            matches!(identify_archive(&loose), Ok(ArchiveFormat::Loose(root)) if root == std::path::Path::new("Pack"))
        );
        assert!(identify_archive(&archive(&[("notes.txt", "")])).is_err());
    }

    #[test]
    fn client_layer_always_wins_even_when_first_in_zip() {
        let mut pack = archive(&[
            ("client-overrides/config/a", "client"),
            ("overrides/config/a", "common"),
        ]);
        let staging = tempfile::tempdir().unwrap();
        extract_layer(&mut pack, staging.path(), "overrides").unwrap();
        extract_layer(&mut pack, staging.path(), "client-overrides").unwrap();
        assert_eq!(
            fs::read_to_string(staging.path().join("config/a")).unwrap(),
            "client"
        );
    }
}
