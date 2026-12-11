//! Versions de `Json`, `Path` et `Query` dont les erreurs utilisent le format `AppError`.
//!
//! Avec `axum::Json`, un body invalide renvoie un texte brut ; avec `AppJson`, la même erreur
//! renvoie `{ "code": "...", "message": "..." }`. À utiliser à la place de `Json` / `Path`
//! dans les paramètres des handlers.

use axum::extract::{FromRequest, FromRequestParts};

use crate::errors::AppError;

/// Body JSON. Ex. : `AppJson(payload): AppJson<LoginRequest>`
#[derive(FromRequest)]
#[from_request(via(axum::Json), rejection(AppError))]
pub struct AppJson<T>(pub T);

/// Paramètre d'URL. Ex. : `AppPath(id): AppPath<Uuid>` pour `/users/:id`
#[derive(FromRequestParts)]
#[from_request(via(axum::extract::Path), rejection(AppError))]
pub struct AppPath<T>(pub T);

/// Paramètres de la query string. Ex. : `AppQuery(query): AppQuery<UsersQuery>` pour `/users?include_clients=true`
#[derive(FromRequestParts)]
#[from_request(via(axum::extract::Query), rejection(AppError))]
pub struct AppQuery<T>(pub T);
