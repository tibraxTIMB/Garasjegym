// Human instructions are display-only. Never interpret them as completed work or score.
export function partInstruction(value){return typeof value==='string'?value.trim().slice(0,800):''}
export function blockInstruction(block){return partInstruction(block?.instruction)}
export function instructionTimerSettings(settings,block){const instruction=blockInstruction(block);return instruction?{...settings,workout_schema:{...settings?.workout_schema,part_instruction:instruction}}:settings}

// Older builders filled this exact placeholder even when the coach left the goal blank.
export function trainingGoal(value){
 const text=typeof value==='string'?value:''
 return text.trim()==='Jamn intensitet · teknisk kvalitet · kontrollert tempo'?'':text
}

export function workoutInstruction(schema){
 return typeof schema?.coach_notes==='string'?schema.coach_notes.trim():''
}

export function timerInstruction(schema,parent){
 const whole=workoutInstruction(parent)||workoutInstruction(schema)
 const part=partInstruction(schema?.part_instruction)||partInstruction(schema?.custom_instructions)
 return [...new Set([whole,part].filter(Boolean))].join('\n\n')
}
