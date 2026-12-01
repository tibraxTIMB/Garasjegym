export function receiptLabel(row){if(!row)return 'Ingen registrert mottaksstatus';if(row.acknowledged_at)return 'Stadfesta av kunden';if(row.read_at)return 'Registrert som lese';return 'Varsel registrert – ikkje stadfesta'}

// A notification is historical evidence only. A newer session update invalidates
// any assumption that the receipt confirms the currently displayed appointment.
export function receiptRevisionState(row,revision){
 if(!row)return 'none'
 const sent=Date.parse(row.sent_at||''),updated=Date.parse(revision||'')
 if(!Number.isFinite(sent)||!Number.isFinite(updated))return 'unknown'
 return sent<updated?'historical':'not-older'
}
