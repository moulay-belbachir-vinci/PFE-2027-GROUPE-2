/**
 * Télécharge un fichier protégé par JWT et l'ouvre dans un nouvel onglet
 * (ou le télécharge directement si la popup est bloquée).
 */
export async function openBlobInNewTab(loadBlob: () => Promise<Blob>, fileName: string): Promise<void> {
  // L'onglet doit être ouvert pendant le geste utilisateur sinon le navigateur bloque la popup.
  const tab = window.open('', '_blank')
  try {
    const blob = await loadBlob()
    const url = URL.createObjectURL(blob)
    if (tab) {
      tab.location.href = url
    } else {
      const link = document.createElement('a')
      link.href = url
      link.download = fileName
      link.click()
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (err) {
    tab?.close()
    throw err
  }
}
