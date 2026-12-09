//! Stockage de fichiers dans un bucket compatible S3 (MinIO en local / Docker).
//!
//! Les controllers ne connaissent que le trait `FileStorage` : en test on le remplace
//! par `MockFileStorage`, en production c'est `S3Storage` qui parle à MinIO.

use anyhow::Context;
use async_trait::async_trait;
use s3::{creds::Credentials, Bucket, BucketConfiguration, Region};

use crate::config::S3Config;

#[cfg(test)]
use mockall::automock;

#[cfg_attr(test, automock)]
#[async_trait]
pub trait FileStorage: Send + Sync {
    /// Enregistre (ou remplace) le fichier `key`.
    async fn put(&self, key: &str, content: Vec<u8>, content_type: &str) -> anyhow::Result<()>;

    /// Renvoie le contenu du fichier `key`.
    async fn get(&self, key: &str) -> anyhow::Result<Vec<u8>>;

    /// Supprime le fichier `key` (pas d'erreur s'il n'existe pas).
    async fn delete(&self, key: &str) -> anyhow::Result<()>;
}

pub struct S3Storage {
    bucket: Box<Bucket>,
}

impl S3Storage {
    /// Se connecte au bucket et le crée s'il n'existe pas encore (premier lancement).
    pub async fn connect(config: &S3Config) -> anyhow::Result<Self> {
        let region = Region::Custom {
            region: config.region.clone(),
            endpoint: config.endpoint.clone(),
        };
        let credentials = Credentials::new(
            Some(&config.access_key),
            Some(&config.secret_key),
            None,
            None,
            None,
        )
        .context("invalid S3 credentials")?;

        // "path style" : http://minio:9000/<bucket>/<key> (MinIO ne gère pas <bucket>.minio:9000)
        let bucket = Bucket::new(&config.bucket, region.clone(), credentials.clone())?.with_path_style();

        let exists = bucket
            .exists()
            .await
            .with_context(|| format!("cannot reach S3 storage at {}", config.endpoint))?;

        if !exists {
            Bucket::create_with_path_style(
                &config.bucket,
                region,
                credentials,
                BucketConfiguration::private(),
            )
            .await
            .with_context(|| format!("cannot create S3 bucket {}", config.bucket))?;
            tracing::info!("bucket S3 \"{}\" créé", config.bucket);
        }

        Ok(Self { bucket })
    }
}

#[async_trait]
impl FileStorage for S3Storage {
    async fn put(&self, key: &str, content: Vec<u8>, content_type: &str) -> anyhow::Result<()> {
        self.bucket
            .put_object_with_content_type(key, &content, content_type)
            .await
            .with_context(|| format!("S3 put {key}"))?;
        Ok(())
    }

    async fn get(&self, key: &str) -> anyhow::Result<Vec<u8>> {
        let response = self
            .bucket
            .get_object(key)
            .await
            .with_context(|| format!("S3 get {key}"))?;
        Ok(response.bytes().to_vec())
    }

    async fn delete(&self, key: &str) -> anyhow::Result<()> {
        self.bucket
            .delete_object(key)
            .await
            .with_context(|| format!("S3 delete {key}"))?;
        Ok(())
    }
}
