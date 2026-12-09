import { STAGES } from './stages.js'
import { parHuman } from './sim.js'
console.log(JSON.stringify(STAGES.map(s => parHuman(s))))
