use async_trait::async_trait;
use chrono::NaiveDate;
use sqlx::{PgConnection, PgPool};
use uuid::Uuid;

use crate::models::subscription::Subscription;
use crate::models::subscription_deferral::{
    SubscriptionDeferral, STATUS_APPROVED, STATUS_PENDING, STATUS_REJECTED,
};
use crate::repositories::subscription_repository;

#[cfg(test)]
use mockall::automock;

/// SELECT commun aux lectures (demande + client + abonnement/activité/formule).
const SELECT_DEFERRAL: &str = "SELECT
        sd.id,
        sd.subscription_id,
        sd.user_id,
        sd.incapacity_start_date,
        sd.incapacity_end_date,
        sd.incapacity_days,
        sd.comment,
        sd.file_name,
        sd.content_type,
        sd.size_bytes,
        sd.status,
        sd.reviewed_by,
        sd.reviewed_at,
        sd.created_at,
        u.first_name,
        u.last_name,
        u.email,
        a.name AS activity_name,
        f.description AS formula_description,
        s.start_date AS subscription_start_date,
        s.end_date AS subscription_end_date,
        s.status AS subscription_status,
        sd.file_key
    FROM subscription_deferral sd
    JOIN users u ON u.id = sd.user_id
    JOIN subscription s ON s.id = sd.subscription_id
    JOIN activity a ON a.id = s.activity_id
    JOIN formula f ON f.id = s.formula_id";

/// Demande de report prête à être enregistrée (le fichier est déjà stocké dans S3).
#[derive(Debug, Clone)]
pub struct NewSubscriptionDeferral {
    pub id: Uuid,
    pub subscription_id: Uuid,
    pub user_id: Uuid,
    pub incapacity_start_date: NaiveDate,
    pub incapacity_end_date: NaiveDate,
    pub incapacity_days: i32,
    pub comment: Option<String>,
    pub file_key: String,
    pub file_name: String,
    pub content_type: String,
    pub size_bytes: i64,
}

#[derive(Debug)]
pub enum CreateDeferralOutcome {
    Created(SubscriptionDeferral),
    /// Une demande est déjà en attente pour cet abonnement.
    AlreadyPending,
}

#[derive(Debug, Clone)]
pub struct NewDeferralFile {
    pub file_key: String,
    pub file_name: String,
    pub content_type: String,
    pub size_bytes: i64,
}

#[derive(Debug, Clone)]
pub struct UpdateSubscriptionDeferral {
    pub id: Uuid,
    pub user_id: Uuid,
    pub incapacity_start_date: NaiveDate,
    pub incapacity_end_date: NaiveDate,
    pub incapacity_days: i32,
    pub comment: Option<String>,
    pub new_file: Option<NewDeferralFile>,
}

#[derive(Debug)]
pub enum UpdateDeferralOutcome {
    Updated(SubscriptionDeferral),
    NotFound,
    Forbidden,
    NotPending,
}

#[derive(Debug)]
pub enum ApproveOutcome {
    Approved(SubscriptionDeferral),
    NotFound,
    NotPending,
    SubscriptionNotActive,
}

#[derive(Debug)]
pub enum RejectOutcome {
    Rejected(SubscriptionDeferral),
    NotFound,
    NotPending,
}

/// Accès aux demandes de report d'abonnement, mockable dans les tests unitaires.
#[cfg_attr(test, automock)]
#[async_trait]
pub trait SubscriptionDeferralRepository: Send + Sync {
    async fn find_subscription_by_id(
        &self,
        subscription_id: Uuid,
    ) -> Result<Option<Subscription>, sqlx::Error>;

    async fn has_pending_for_subscription(
        &self,
        subscription_id: Uuid,
    ) -> Result<bool, sqlx::Error>;

    async fn create(
        &self,
        deferral: NewSubscriptionDeferral,
    ) -> Result<CreateDeferralOutcome, sqlx::Error>;

    async fn find_by_id(&self, id: Uuid) -> Result<Option<SubscriptionDeferral>, sqlx::Error>;

    async fn find_by_user(
        &self,
        user_id: Uuid,
    ) -> Result<Vec<SubscriptionDeferral>, sqlx::Error>;

    async fn find_all(
        &self,
        status: Option<String>,
    ) -> Result<Vec<SubscriptionDeferral>, sqlx::Error>;

    async fn approve(&self, id: Uuid, reviewer_id: Uuid) -> Result<ApproveOutcome, sqlx::Error>;

    async fn reject(&self, id: Uuid, reviewer_id: Uuid) -> Result<RejectOutcome, sqlx::Error>;

    async fn update_pending(
        &self,
        update: UpdateSubscriptionDeferral,
    ) -> Result<UpdateDeferralOutcome, sqlx::Error>;
}

pub struct PgSubscriptionDeferralRepository {
    db: PgPool,
}

impl PgSubscriptionDeferralRepository {
    pub fn new(db: PgPool) -> Self {
        Self { db }
    }
}

async fn mark_reviewed_tx(
    conn: &mut PgConnection,
    id: Uuid,
    status: &str,
    reviewer_id: Uuid,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "UPDATE subscription_deferral
         SET status = $2, reviewed_by = $3, reviewed_at = now()
         WHERE id = $1 AND status = $4",
    )
    .bind(id)
    .bind(status)
    .bind(reviewer_id)
    .bind(STATUS_PENDING)
    .execute(conn)
    .await?;
    Ok(())
}

async fn fetch_by_id_with(
    conn: &mut PgConnection,
    id: Uuid,
) -> Result<Option<SubscriptionDeferral>, sqlx::Error> {
    let sql = format!("{SELECT_DEFERRAL} WHERE sd.id = $1");
    sqlx::query_as::<_, SubscriptionDeferral>(&sql)
        .bind(id)
        .fetch_optional(conn)
        .await
}

#[async_trait]
impl SubscriptionDeferralRepository for PgSubscriptionDeferralRepository {
    async fn find_subscription_by_id(
        &self,
        subscription_id: Uuid,
    ) -> Result<Option<Subscription>, sqlx::Error> {
        subscription_repository::find_by_id(&self.db, subscription_id).await
    }

    async fn has_pending_for_subscription(
        &self,
        subscription_id: Uuid,
    ) -> Result<bool, sqlx::Error> {
        sqlx::query_scalar::<_, bool>(
            "SELECT EXISTS (
                 SELECT 1 FROM subscription_deferral
                 WHERE subscription_id = $1 AND status = $2
             )",
        )
        .bind(subscription_id)
        .bind(STATUS_PENDING)
        .fetch_one(&self.db)
        .await
    }

    async fn create(
        &self,
        deferral: NewSubscriptionDeferral,
    ) -> Result<CreateDeferralOutcome, sqlx::Error> {
        let inserted = sqlx::query(
            "INSERT INTO subscription_deferral (
                 id, subscription_id, user_id,
                 incapacity_start_date, incapacity_end_date, incapacity_days,
                 comment, file_key, file_name, content_type, size_bytes
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
             ON CONFLICT (subscription_id) WHERE status = 'PENDING' DO NOTHING",
        )
        .bind(deferral.id)
        .bind(deferral.subscription_id)
        .bind(deferral.user_id)
        .bind(deferral.incapacity_start_date)
        .bind(deferral.incapacity_end_date)
        .bind(deferral.incapacity_days)
        .bind(&deferral.comment)
        .bind(&deferral.file_key)
        .bind(&deferral.file_name)
        .bind(&deferral.content_type)
        .bind(deferral.size_bytes)
        .execute(&self.db)
        .await?;

        if inserted.rows_affected() == 0 {
            return Ok(CreateDeferralOutcome::AlreadyPending);
        }

        let created = self
            .find_by_id(deferral.id)
            .await?
            .ok_or(sqlx::Error::RowNotFound)?;
        Ok(CreateDeferralOutcome::Created(created))
    }

    async fn find_by_id(&self, id: Uuid) -> Result<Option<SubscriptionDeferral>, sqlx::Error> {
        let mut conn = self.db.acquire().await?;
        fetch_by_id_with(&mut conn, id).await
    }

    async fn find_by_user(
        &self,
        user_id: Uuid,
    ) -> Result<Vec<SubscriptionDeferral>, sqlx::Error> {
        let sql = format!("{SELECT_DEFERRAL} WHERE sd.user_id = $1 ORDER BY sd.created_at DESC");
        sqlx::query_as::<_, SubscriptionDeferral>(&sql)
            .bind(user_id)
            .fetch_all(&self.db)
            .await
    }

    async fn find_all(
        &self,
        status: Option<String>,
    ) -> Result<Vec<SubscriptionDeferral>, sqlx::Error> {
        let sql = format!(
            "{SELECT_DEFERRAL}
             WHERE ($1::VARCHAR IS NULL OR sd.status = $1)
             ORDER BY sd.created_at DESC"
        );
        sqlx::query_as::<_, SubscriptionDeferral>(&sql)
            .bind(status)
            .fetch_all(&self.db)
            .await
    }

    async fn approve(&self, id: Uuid, reviewer_id: Uuid) -> Result<ApproveOutcome, sqlx::Error> {
        let mut tx = self.db.begin().await?;

        let row = sqlx::query_as::<_, (Uuid, i32, String)>(
            "SELECT subscription_id, incapacity_days, status
             FROM subscription_deferral
             WHERE id = $1
             FOR UPDATE",
        )
        .bind(id)
        .fetch_optional(&mut *tx)
        .await?;

        let Some((subscription_id, incapacity_days, status)) = row else {
            return Ok(ApproveOutcome::NotFound);
        };
        if status != STATUS_PENDING {
            return Ok(ApproveOutcome::NotPending);
        }

        mark_reviewed_tx(&mut *tx, id, STATUS_APPROVED, reviewer_id).await?;

        let extended = subscription_repository::extend_subscription_in(
            &mut *tx,
            subscription_id,
            incapacity_days,
        )
        .await?;
        if extended.is_none() {
            // La transaction est annulée au drop : la demande reste PENDING.
            return Ok(ApproveOutcome::SubscriptionNotActive);
        }

        let updated = fetch_by_id_with(&mut *tx, id)
            .await?
            .ok_or(sqlx::Error::RowNotFound)?;
        tx.commit().await?;

        Ok(ApproveOutcome::Approved(updated))
    }

    async fn reject(&self, id: Uuid, reviewer_id: Uuid) -> Result<RejectOutcome, sqlx::Error> {
        let mut tx = self.db.begin().await?;

        let status = sqlx::query_scalar::<_, String>(
            "SELECT status
             FROM subscription_deferral
             WHERE id = $1
             FOR UPDATE",
        )
        .bind(id)
        .fetch_optional(&mut *tx)
        .await?;

        let Some(status) = status else {
            return Ok(RejectOutcome::NotFound);
        };
        if status != STATUS_PENDING {
            return Ok(RejectOutcome::NotPending);
        }

        mark_reviewed_tx(&mut *tx, id, STATUS_REJECTED, reviewer_id).await?;

        let updated = fetch_by_id_with(&mut *tx, id)
            .await?
            .ok_or(sqlx::Error::RowNotFound)?;
        tx.commit().await?;

        Ok(RejectOutcome::Rejected(updated))
    }

    async fn update_pending(
        &self,
        update: UpdateSubscriptionDeferral,
    ) -> Result<UpdateDeferralOutcome, sqlx::Error> {
        let mut tx = self.db.begin().await?;

        let row = sqlx::query_as::<_, (Uuid, String)>(
            "SELECT user_id, status
             FROM subscription_deferral
             WHERE id = $1
             FOR UPDATE",
        )
        .bind(update.id)
        .fetch_optional(&mut *tx)
        .await?;

        let Some((owner_id, status)) = row else {
            return Ok(UpdateDeferralOutcome::NotFound);
        };
        if owner_id != update.user_id {
            return Ok(UpdateDeferralOutcome::Forbidden);
        }
        if status != STATUS_PENDING {
            return Ok(UpdateDeferralOutcome::NotPending);
        }

        let (file_key, file_name, content_type, size_bytes) = match update.new_file {
            Some(f) => (
                Some(f.file_key),
                Some(f.file_name),
                Some(f.content_type),
                Some(f.size_bytes),
            ),
            None => (None, None, None, None),
        };

        sqlx::query(
            "UPDATE subscription_deferral
             SET incapacity_start_date = $2,
                 incapacity_end_date = $3,
                 incapacity_days = $4,
                 comment = $5,
                 file_key = COALESCE($6, file_key),
                 file_name = COALESCE($7, file_name),
                 content_type = COALESCE($8, content_type),
                 size_bytes = COALESCE($9, size_bytes)
             WHERE id = $1 AND status = $10",
        )
        .bind(update.id)
        .bind(update.incapacity_start_date)
        .bind(update.incapacity_end_date)
        .bind(update.incapacity_days)
        .bind(&update.comment)
        .bind(&file_key)
        .bind(&file_name)
        .bind(&content_type)
        .bind(size_bytes)
        .bind(STATUS_PENDING)
        .execute(&mut *tx)
        .await?;

        let updated = fetch_by_id_with(&mut *tx, update.id)
            .await?
            .ok_or(sqlx::Error::RowNotFound)?;
        tx.commit().await?;

        Ok(UpdateDeferralOutcome::Updated(updated))
    }
}
