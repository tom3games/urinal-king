import { STAGES } from './stages.js'
import { analyze, solved, create } from './sim.js'
STAGES.forEach((st, i) => { const r = analyze(st); console.log(i + 1, 'solvedAtStart', solved(create(st)), 'par', r.par, 'states', r.states, 'dead', r.dead, r.deadEx && JSON.stringify(r.deadEx.people.map(p=>p.type[0]+p.pos)) + ' ev' + r.deadEx.ev) })
