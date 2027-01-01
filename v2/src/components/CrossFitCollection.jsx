export default function CrossFitCollection({wods=[]}){
 const dates=wods.filter(w=>!w.is_archived&&w.is_published&&w.timer_settings?.workout_schema?.library_category==='CrossFit.com')
  .map(w=>w.timer_settings.workout_schema.external_source?.date).filter(Boolean).sort()
 return <section style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',padding:'8px 0'}} aria-label="CrossFit.com">
  <a href="https://www.crossfit.com/workout/" target="_blank" rel="noopener noreferrer">Dagens økt på CrossFit.com</a>
  {dates.length>0&&<small>Siste økt i GG · {dates.at(-1)}</small>}
  <small>GarasjeGym er uavhengig av CrossFit. Kjeldeinnhaldet tilhøyrer CrossFit.</small>
 </section>
}
