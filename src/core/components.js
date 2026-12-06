// Connected components: kaun se nodes aapas mein jure hain
export function connectedComponents(graph) {
  const comp = new Array(graph.size).fill(-1)
  let count = 0

  for (let s = 0; s < graph.size; s++) {
    if (comp[s] !== -1) continue

    const queue = [s]
    let head = 0               // shift() slow hota hai, isliye head index
    comp[s] = count

    while (head < queue.length) {
      const u = queue[head++]
      for (const { to } of graph.neighbors(u)) {
        if (comp[to] === -1) {
          comp[to] = count
          queue.push(to)
        }
      }
    }
    count++
  }
  return { comp, count }
}
