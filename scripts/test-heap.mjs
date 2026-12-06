import { MinHeap } from '../src/core/MinHeap.js'

const h = new MinHeap()
;[[0, 5], [1, 3], [2, 8], [3, 1], [4, 4]].forEach(([v, d]) => h.push(v, d))

const out = []
while (!h.isEmpty()) out.push(h.pop().dist)
console.log(out) // [1, 3, 4, 5, 8] aana chahiye