// Human instructions are display-only. Never interpret them as completed work or score.
export function partInstruction(value){return typeof value==='string'?value.trim().slice(0,800):''}
export function blockInstruction(block){return partInstruction(block?.instruction)}
export function instructionTimerSettings(settings,block){const instruction=blockInstruction(block);return instruction?{...settings,workout_schema:{...settings?.workout_schema,part_instruction:instruction}}:settings}
