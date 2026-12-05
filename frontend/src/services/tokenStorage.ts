// Le JWT est gardé dans le localStorage : il survit au rechargement de la page
// (et à la fermeture du navigateur) jusqu'à la déconnexion ou son expiration.
const TOKEN_KEY = 'kineline.token'

function getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY)
}

function setToken(token: string): void {
    localStorage.setItem(TOKEN_KEY, token)
}

function clearToken(): void {
    localStorage.removeItem(TOKEN_KEY)
}

export { TOKEN_KEY, getToken, setToken, clearToken }
