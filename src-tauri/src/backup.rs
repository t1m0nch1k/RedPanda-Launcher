use chrono::Local;
use std::fs::{self, File};
use std::path::{Path, PathBuf};
use tauri::AppHandle;
use zip::ZipWriter;

pub fn backup_saves(instance_dir: &Path) -> Result<(), String> {
    let saves_dir = instance_dir.join("saves");
    if !saves_dir.exists() || !contains_world(&saves_dir)? {
        // No saves to backup
        return Ok(());
    }

    let backups_dir = instance_dir.join("backups");
    if !backups_dir.exists() {
        std::fs::create_dir_all(&backups_dir)
            .map_err(|e| format!("Failed to create backups dir: {}", e))?;
    }

    let now = Local::now();
    let timestamp = now.format("%Y-%m-%d_%H-%M-%S").to_string();
    let zip_filename = format!("saves_{}_{}.zip", timestamp, uuid::Uuid::new_v4());
    let zip_path = backups_dir.join(&zip_filename);

    let temporary = tempfile::NamedTempFile::new_in(&backups_dir).map_err(|e| e.to_string())?;
    let zip_file = temporary.reopen().map_err(|e| e.to_string())?;
    let mut zip = ZipWriter::new(zip_file);
    let options = zip::write::SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Deflated)
        .unix_permissions(0o755);

    // Recursively add all files in saves/ to the zip
    add_dir_to_zip(&saves_dir, &saves_dir, &mut zip, options)?;

    zip.finish()
        .map_err(|e| format!("Failed to finish zip: {}", e))?;
    {
        let mut archive = zip::ZipArchive::new(temporary.reopen().map_err(|e| e.to_string())?)
            .map_err(|e| e.to_string())?;
        validate_backup(&mut archive)?;
    }
    temporary
        .persist_noclobber(zip_path)
        .map_err(|e| e.to_string())?;
    rotate_backups(&backups_dir, 5)?;

    Ok(())
}

fn add_dir_to_zip(
    root: &Path,
    dir: &Path,
    zip: &mut ZipWriter<File>,
    options: zip::write::SimpleFileOptions,
) -> Result<(), String> {
    if !dir.is_dir() {
        return Ok(());
    }

    for entry in std::fs::read_dir(dir).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path();
        if entry.file_type().map_err(|e| e.to_string())?.is_symlink() {
            return Err("Ссылка в каталоге сохранений".into());
        }
        if entry.file_name() == "session.lock" {
            continue;
        }

        let name = path
            .strip_prefix(root)
            .map_err(|e| e.to_string())?
            .to_str()
            .ok_or_else(|| "Invalid UTF-8 in path".to_string())?;

        // convert to unix path format for zip
        let name = name.replace("\\", "/");

        if path.is_file() {
            zip.start_file(name, options).map_err(|e| e.to_string())?;
            let mut f = File::open(&path).map_err(|e| e.to_string())?;
            std::io::copy(&mut f, zip).map_err(|e| e.to_string())?;
        } else if path.is_dir() {
            // we could add directory entries, but it's often not strictly necessary if we just add the files with full paths
            // however, some zip tools prefer them. Let's just recurse.
            add_dir_to_zip(root, &path, zip, options)?;
        }
    }
    Ok(())
}

fn rotate_backups(backups_dir: &Path, keep: usize) -> Result<(), String> {
    let mut files: Vec<(std::time::SystemTime, PathBuf)> = fs::read_dir(backups_dir)
        .map_err(|e| e.to_string())?
        .flatten()
        .filter_map(|entry| {
            let path = entry.path();
            let name = path.file_stem()?.to_str()?;
            let (_, id) = name.rsplit_once('_')?;
            if !name.starts_with("saves_")
                || uuid::Uuid::parse_str(id).is_err()
                || path.extension().and_then(|e| e.to_str()) != Some("zip")
            {
                return None;
            }
            let modified = entry.metadata().ok()?.modified().ok()?;
            Some((modified, path))
        })
        .collect();
    files.sort_by_key(|(modified, _)| *modified);
    for (_, path) in files.into_iter().rev().skip(keep) {
        fs::remove_file(path).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub async fn list_backups(instance_id: String) -> Result<Vec<String>, String> {
    let instance = crate::security::instance_dir(&instance_id)?;
    let backups = instance.join("backups");
    if !backups.exists() {
        return Ok(Vec::new());
    }
    let mut result = Vec::new();
    for prefix in ["", "worlds/"] {
        let folder = backups.join(prefix);
        if !folder.is_dir() {
            continue;
        }
        for entry in fs::read_dir(folder).map_err(|error| error.to_string())? {
            let entry = entry.map_err(|error| error.to_string())?;
            if entry
                .file_type()
                .map_err(|error| error.to_string())?
                .is_file()
                && entry
                    .path()
                    .extension()
                    .is_some_and(|ext| ext.eq_ignore_ascii_case("zip"))
            {
                result.push(format!("{prefix}{}", entry.file_name().to_string_lossy()));
            }
        }
    }
    result.sort();
    Ok(result)
}

#[tauri::command]
pub async fn restore_backup(
    app: AppHandle,
    instance_id: String,
    filename: String,
) -> Result<(), String> {
    let _reservation = crate::runstate::reserve_launch(&app, &instance_id)?;
    let instance = crate::security::instance_dir(&instance_id)?;
    let name = filename.strip_prefix("worlds/").unwrap_or(&filename);
    crate::security::validate_filename(name)?;
    let backup = crate::security::safe_join(&instance.join("backups"), &filename)?;
    if !backup.exists() {
        return Err("Резервная копия не найдена".to_string());
    }
    restore_archive(&instance, &backup)
}

fn restore_archive(instance: &Path, backup: &Path) -> Result<(), String> {
    let file = File::open(backup).map_err(|e| e.to_string())?;
    let mut archive = zip::ZipArchive::new(file).map_err(|e| e.to_string())?;
    validate_backup(&mut archive)?;
    let staging = tempfile::Builder::new()
        .prefix("redpanda-restore-")
        .tempdir_in(instance)
        .map_err(|e| e.to_string())?;
    for index in 0..archive.len() {
        let mut entry = archive.by_index(index).map_err(|e| e.to_string())?;
        let relative = entry.enclosed_name().ok_or("Небезопасный путь в backup")?;
        let target = crate::security::safe_join(staging.path(), &relative.to_string_lossy())?;
        if entry.is_dir() {
            fs::create_dir_all(&target).map_err(|e| e.to_string())?;
        } else {
            if let Some(parent) = target.parent() {
                fs::create_dir_all(parent).map_err(|e| e.to_string())?;
            }
            let mut output = File::create(target).map_err(|e| e.to_string())?;
            std::io::copy(&mut entry, &mut output).map_err(|e| e.to_string())?;
        }
    }
    if !contains_world(staging.path())? {
        return Err("В резервной копии нет миров".into());
    }
    let saves = instance.join("saves");
    fs::create_dir_all(&saves).map_err(|error| error.to_string())?;
    let mut restored: Vec<(PathBuf, PathBuf)> = Vec::new();
    let mut sources = Vec::new();
    for entry in fs::read_dir(staging.path()).map_err(|error| error.to_string())? {
        let path = entry.map_err(|error| error.to_string())?.path();
        if path.is_dir() && path.join("level.dat").is_file() {
            crate::engine::worlds::parse_level_dat(&path.join("level.dat"))?;
            sources.push(path);
        }
    }
    for source in sources {
        let name = source
            .file_name()
            .ok_or("Нет имени мира")?
            .to_string_lossy();
        let mut destination = saves.join(name.as_ref());
        let mut index = 1;
        while destination.exists() {
            destination = saves.join(format!("{name} ({index})"));
            index += 1;
        }
        if let Err(error) = fs::rename(&source, &destination) {
            for (original, published) in restored.into_iter().rev() {
                if let Err(rollback) = fs::rename(published, original) {
                    return Err(format!(
                        "Восстановлена часть миров. Ошибка отката: {rollback}"
                    ));
                }
            }
            return Err(format!("Ошибка восстановления: {error}"));
        }
        restored.push((source, destination));
    }
    Ok(())
}

fn validate_backup(archive: &mut zip::ZipArchive<File>) -> Result<(), String> {
    if archive.len() > 10_000 {
        return Err("Backup contains too many files".to_string());
    }
    let mut unpacked_size = 0u64;
    for index in 0..archive.len() {
        let entry = archive.by_index(index).map_err(|e| e.to_string())?;
        unpacked_size = unpacked_size
            .checked_add(entry.size())
            .ok_or_else(|| "Backup size overflow".to_string())?;
        if entry.size() > 1024 * 1024 * 1024 || unpacked_size > 8 * 1024 * 1024 * 1024 {
            return Err("Backup exceeds the unpacked size limit".to_string());
        }
        if entry.compressed_size() > 0 && entry.size() / entry.compressed_size() > 1_000 {
            return Err("Backup contains suspicious compression".to_string());
        }
    }
    Ok(())
}

fn contains_world(saves: &Path) -> Result<bool, String> {
    for entry in fs::read_dir(saves).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        if entry.file_type().map_err(|e| e.to_string())?.is_dir()
            && entry.path().join("level.dat").is_file()
            && crate::engine::worlds::parse_level_dat(&entry.path().join("level.dat")).is_ok()
        {
            return Ok(true);
        }
    }
    Ok(false)
}
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn empty_saves_never_rotate_a_world_backup() {
        let instance = tempfile::tempdir().unwrap();
        let saves = instance.path().join("saves");
        let world = saves.join("World");
        fs::create_dir_all(&world).unwrap();
        use std::io::Write;
        let mut encoder = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::default());
        encoder
            .write_all(&crate::engine::worlds::tests::build_synthetic_level_dat())
            .unwrap();
        fs::write(world.join("level.dat"), encoder.finish().unwrap()).unwrap();
        backup_saves(instance.path()).unwrap();
        let backups = instance.path().join("backups");
        let original = fs::read_dir(&backups)
            .unwrap()
            .next()
            .unwrap()
            .unwrap()
            .path();

        fs::remove_file(world.join("level.dat")).unwrap();
        fs::remove_dir(&world).unwrap();
        for _ in 0..6 {
            backup_saves(instance.path()).unwrap();
        }

        assert!(original.is_file());
        fs::create_dir_all(&world).unwrap();
        fs::write(world.join("level.dat"), b"current").unwrap();
        restore_archive(instance.path(), &original).unwrap();
        assert_eq!(fs::read(world.join("level.dat")).unwrap(), b"current");
        assert!(saves.join("World (1)/level.dat").is_file());
        assert_eq!(fs::read_dir(backups).unwrap().count(), 1);
    }
}
