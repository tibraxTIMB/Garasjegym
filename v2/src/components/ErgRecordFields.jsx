export default function ErgRecordFields({item,onChange}){
 return <details className="gg-erg-record-fields"><summary>Registrer målt PR-distanse og tid</summary>
 <small>Berre ein faktisk samanhengande bolk, til dømes 500 m i AMRAP. Ikkje heile WOD-tida eller eit utrekna snitt.</small>
 <div className="engine-fields"><label>Distanse (m)<input type="number" inputMode="decimal" min="0.1" step="any" value={item.ergMeters??''} onChange={e=>onChange({ergMeters:e.target.value})}/></label><label>Tid (sek)<input type="number" inputMode="decimal" min="0.1" step="any" value={item.ergSeconds??''} onChange={e=>onChange({ergSeconds:e.target.value})}/></label></div>
 </details>
}
