use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize)]
pub struct GameVersion {
    pub id: String,
    pub r#type: String, // "release", "snapshot", etc.
}

#[derive(Serialize, Deserialize)]
struct MojangManifest {
    versions: Vec<GameVersion>,
}

/// Tries every URL in order and returns the first JSON array that parses,
/// keeping the last error so a total failure is still explained to the caller.
async fn fetch_json_list<S: AsRef<str>>(
    client: &reqwest::Client,
    urls: impl IntoIterator<Item = S>,
) -> Result<Vec<serde_json::Value>, String> {
    let mut last_err = String::new();
    for url in urls {
        let url = url.as_ref();
        let res = match client.get(url).send().await {
            Ok(res) if res.status().is_success() => res,
            Ok(res) => {
                last_err = format!("HTTP {} from {url}", res.status());
                continue;
            }
            Err(e) => {
                last_err = format!("Network error from {url}: {e}");
                continue;
            }
        };
        match res.json::<Vec<serde_json::Value>>().await {
            Ok(data) => return Ok(data),
            Err(e) => last_err = format!("JSON error from {url}: {e}"),
        }
    }
    Err(last_err)
}

#[tauri::command]
pub async fn get_minecraft_versions(
    app: tauri::AppHandle,
    include_snapshots: Option<bool>,
) -> Result<Vec<String>, String> {
    let client = crate::downloads::trusted_download_client(&format!(
        "RedPandaLauncher/{}",
        env!("REDPANDA_VERSION")
    ))?;
    let manifest_urls = [
        "https://launchermeta.mojang.com/mc/game/version_manifest_v2.json",
        "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json",
        "https://bmclapi2.bangbang93.com/mc/game/version_manifest_v2.json",
    ];

    let cache_path = crate::security::launcher_data_dir()
        .ok()
        .and_then(|d| crate::security::safe_join(&d, ".cache").ok())
        .map(|d| {
            let _ = std::fs::create_dir_all(&d);
            d.join("version_manifest_v2.json")
        });

    let mut manifest_res: Option<MojangManifest> = None;
    let mut last_err = String::new();

    for url in manifest_urls {
        match client.get(url).send().await {
            Ok(res) if res.status().is_success() => match res.json::<MojangManifest>().await {
                Ok(m) => {
                    let cached = serde_json::to_vec(&m).ok();
                    if let (Some(cp), Some(bytes)) = (cache_path.as_ref(), cached.as_ref()) {
                        let _ = crate::storage::atomic_write(cp, bytes);
                    }
                    manifest_res = Some(m);
                    break;
                }
                Err(e) => last_err = format!("JSON error from {}: {}", url, e),
            },
            Ok(res) => last_err = format!("HTTP {} from {}", res.status(), url),
            Err(e) => last_err = format!("Network error from {}: {}", url, e),
        }
    }

    if manifest_res.is_none() {
        manifest_res = cache_path
            .as_deref()
            .and_then(|cp| std::fs::read(cp).ok())
            .and_then(|data| serde_json::from_slice::<MojangManifest>(&data).ok());
        if manifest_res.is_some() {
            log::info!("Loaded Minecraft version manifest from disk cache");
        }
    }

    let manifest = manifest_res
        .ok_or_else(|| format!("Failed to fetch Minecraft version manifest: {}", last_err))?;

    let settings = crate::settings::get_settings(app).unwrap_or_default();
    let show_snapshots = include_snapshots.unwrap_or(settings.show_snapshots);

    // Return release versions or both release + snapshots
    let releases = manifest
        .versions
        .into_iter()
        .filter(|v| show_snapshots || v.r#type == "release")
        .map(|v| v.id)
        .filter(|id| {
            if id.starts_with("1.") {
                // Remove versions older than 1.7 for stability/support reasons
                let minor_part = id.strip_prefix("1.").unwrap_or("");
                let minor_str = minor_part
                    .split(|c: char| !c.is_ascii_digit())
                    .next()
                    .unwrap_or("");
                if let Ok(minor) = minor_str.parse::<u32>() {
                    return minor >= 7;
                }
                true
            } else {
                // Keep all modern versions (26.x, 27.x, 2.x) and all snapshots (24w..., 25w..., 26w..., etc.)
                true
            }
        })
        .collect();

    Ok(releases)
}

#[tauri::command]
pub async fn get_loader_versions(
    loader_type: String,
    game_version: String,
) -> Result<Vec<String>, String> {
    let client = crate::downloads::trusted_download_client(&format!(
        "RedPandaLauncher/{}",
        env!("REDPANDA_VERSION")
    ))?;

    match loader_type.as_str() {
        "Vanilla" => Ok(vec![]),
        "Fabric" => {
            let urls = [
                format!(
                    "https://meta.fabricmc.net/v2/versions/loader/{}",
                    game_version
                ),
                format!(
                    "https://bmclapi2.bangbang93.com/fabric-meta/v2/versions/loader/{}",
                    game_version
                ),
            ];
            let data = fetch_json_list(&client, &urls).await?;

            let mut versions = Vec::new();
            for item in data {
                if let Some(loader) = item.get("loader") {
                    if let Some(version) = loader.get("version").and_then(|v| v.as_str()) {
                        versions.push(version.to_string());
                    }
                }
            }
            Ok(versions)
        }
        "Quilt" => {
            let urls = [
                format!(
                    "https://meta.quiltmc.org/v3/versions/loader/{}",
                    game_version
                ),
                format!(
                    "https://bmclapi2.bangbang93.com/quilt-meta/v3/versions/loader/{}",
                    game_version
                ),
            ];
            let data = fetch_json_list(&client, &urls).await?;

            let mut versions = Vec::new();
            for item in data {
                if let Some(loader) = item.get("loader") {
                    if let Some(version) = loader.get("version").and_then(|v| v.as_str()) {
                        versions.push(version.to_string());
                    }
                }
            }
            Ok(versions)
        }
        "NeoForge" => {
            // NeoForge Maven API
            let url =
                "https://maven.neoforged.net/api/maven/versions/releases/net/neoforged/neoforge";
            let res = client.get(url).send().await.map_err(|e| e.to_string())?;
            let data: serde_json::Value = res.json().await.map_err(|e| e.to_string())?;

            let mut versions = Vec::new();
            if let Some(versions_array) = data.get("versions").and_then(|v| v.as_array()) {
                for v in versions_array {
                    if let Some(ver) = v.as_str() {
                        if neoforge_game_version(ver).as_deref() == Some(game_version.as_str()) {
                            versions.push(ver.to_string());
                        }
                    }
                }
            }
            // Reverse so newest is first
            versions.reverse();
            Ok(versions)
        }
        "Forge" => {
            // Forge is tricky. A common approach is using BMCLAPI or just returning an empty list to let lighty-launcher handle it automatically (it auto-picks latest if empty).
            // For now, let's fetch from BMCLAPI which has a nice endpoint for forge versions per game version.
            let url = format!(
                "https://bmclapi2.bangbang93.com/forge/minecraft/{}",
                game_version
            );
            let res = client.get(&url).send().await.map_err(|e| e.to_string())?;

            if !res.status().is_success() {
                return Ok(vec![]);
            }

            let data: Vec<serde_json::Value> = res.json().await.map_err(|e| e.to_string())?;
            let mut versions = Vec::new();

            for item in data {
                if let Some(version) = item.get("version").and_then(|v| v.as_str()) {
                    versions.push(version.to_string());
                }
            }
            Ok(versions)
        }
        _ => Ok(vec![]),
    }
}

#[tauri::command]
pub async fn get_supported_game_versions(loader_type: String) -> Result<Vec<String>, String> {
    let client = crate::downloads::trusted_download_client(&format!(
        "RedPandaLauncher/{}",
        env!("REDPANDA_VERSION")
    ))?;

    match loader_type.as_str() {
        "Fabric" => {
            let urls = [
                "https://meta.fabricmc.net/v2/versions/game",
                "https://bmclapi2.bangbang93.com/fabric-meta/v2/versions/game",
            ];
            let data = fetch_json_list(&client, &urls).await?;
            let mut versions = Vec::new();
            for item in data {
                if let Some(version) = item.get("version").and_then(|v| v.as_str()) {
                    versions.push(version.to_string());
                }
            }
            Ok(versions)
        }
        "Quilt" => {
            let urls = [
                "https://meta.quiltmc.org/v3/versions/game",
                "https://bmclapi2.bangbang93.com/quilt-meta/v3/versions/game",
            ];
            let data = fetch_json_list(&client, &urls).await?;
            let mut versions = Vec::new();
            for item in data {
                if let Some(version) = item.get("version").and_then(|v| v.as_str()) {
                    versions.push(version.to_string());
                }
            }
            Ok(versions)
        }
        "Forge" => {
            let url = "https://bmclapi2.bangbang93.com/forge/minecraft";
            let res = client.get(url).send().await.map_err(|e| e.to_string())?;
            let data: Vec<String> = res.json().await.map_err(|e| e.to_string())?;
            let mut versions = data;
            // Forge API returns them in alphabetical order mostly. We should reverse them or just return.
            versions.reverse();
            Ok(versions)
        }
        "NeoForge" => {
            // NeoForge supports 1.20.1+ essentially. We'll fetch from maven and extract unique prefixes.
            let url =
                "https://maven.neoforged.net/api/maven/versions/releases/net/neoforged/neoforge";
            let res = client.get(url).send().await.map_err(|e| e.to_string())?;
            let data: serde_json::Value = res.json().await.map_err(|e| e.to_string())?;

            let mut versions = Vec::new();
            if let Some(versions_array) = data.get("versions").and_then(|v| v.as_array()) {
                for v in versions_array {
                    if let Some(ver) = v.as_str() {
                        if let Some(mc_version) = neoforge_game_version(ver) {
                            if !versions.contains(&mc_version) {
                                versions.push(mc_version);
                            }
                        }
                    }
                }
            }
            versions.reverse();
            Ok(versions)
        }
        _ => Ok(vec![]), // Empty means all vanilla versions are supported
    }
}

pub(crate) fn neoforge_game_version(loader: &str) -> Option<String> {
    let mut parts = loader.split('.');
    let major = parts.next()?.parse::<u32>().ok()?;
    let minor = parts.next()?.parse::<u32>().ok()?;
    let branch = if major >= 26 {
        major.to_string()
    } else {
        format!("1.{major}")
    };
    Some(if minor == 0 {
        branch
    } else {
        format!("{branch}.{minor}")
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn separate_neoforge_branches() {
        for (loader, game) in [
            ("21.0.1", "1.21"),
            ("21.1.72", "1.21.1"),
            ("21.11.48", "1.21.11"),
            ("26.1.5", "26.1"),
        ] {
            assert_eq!(neoforge_game_version(loader).as_deref(), Some(game));
        }
    }
}
