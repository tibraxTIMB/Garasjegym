export function isUsableSpotifyDevice(device) {
  return Boolean(device?.id) && !device?.is_restricted
}

export function chooseSpotifyDevice(devices, currentId = '') {
  const available = (Array.isArray(devices) ? devices : []).filter(isUsableSpotifyDevice)
  return available.find(device => device.id === currentId)?.id
    || available.find(device => device.is_active)?.id
    || available[0]?.id
    || ''
}

export function spotifyErrorMessage(status, data = {}, retryAfter = '') {
  if (status === 401) {
    return 'Spotify-tilgangen er utløpt eller avvist. Kople frå og til Spotify på nytt.'
  }
  if (status === 403) {
    const detail = data?.error?.message || data?.error_description || ''
    if (/premium|subscription/i.test(detail)) {
      return 'Denne Spotify-funksjonen krev eit Premium-abonnement.'
    }
    return 'Spotify avviste handlinga. Kontroller at kontoen har Premium for avspeling, og at GarasjeGym har fått nødvendige tilgangar.'
  }
  if (status === 404) {
    return 'Spotify fann ikkje avspelingseininga. Opna Spotify på eininga, start avspeling og oppdater einingslista.'
  }
  if (status === 429) {
    return 'Spotify har sett ei mellombels grense. Prøv igjen' + (retryAfter ? ' om ' + retryAfter + ' sekund.' : ' om litt.')
  }
  return data?.error?.message || data?.error_description || 'Spotify-feil (' + status + ').'
}

// Do not translate failed requests into an empty list. Spotify may omit a
// currently playing device from the device list; only use a valid active ID.
export async function readSpotifyDeviceState(request) {
  const response = await request('/me/player/devices')
  if (!Array.isArray(response?.devices)) throw new Error('Spotify returnerte ei ugyldig einingsliste. Prøv igjen.')
  const availableDevices = response.devices.filter(isUsableSpotifyDevice)
  let playback = null
  try { playback = await request('/me/player') }
  catch (error) { if (!availableDevices.length || [401,403,429].includes(error.status)) throw error }
  const active = playback?.device
  if (active?.is_active && isUsableSpotifyDevice(active) && !response.devices.some(device => device?.id === active.id)) {
    availableDevices.push(active)
  }
  return {availableDevices,playback}
}
