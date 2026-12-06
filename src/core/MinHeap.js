export class MinHeap {
  constructor() {
    this.h = [] // har item: { vertex, dist }
  }

  get size() {
    return this.h.length
  }

  isEmpty() {
    return this.h.length === 0
  }

  push(vertex, dist) {
    this.h.push({ vertex, dist })
    this.#up(this.h.length - 1)
  }

  // sab se chhoti dist wala item nikalo
  pop() {
    const top = this.h[0]
    const last = this.h.pop()
    if (this.h.length > 0) {
      this.h[0] = last
      this.#down(0)
    }
    return top
  }
  // animation/debug ke liye: sab se chhoti k entries (heap ko chhede baghair)
  snapshot(k = 5) {
    return [...this.h].sort((a, b) => a.dist - b.dist).slice(0, k)
  }
  // naya item neeche daala tha, jab tak parent se chhota hai upar chadhao
  #up(i) {
    while (i > 0) {
      const p = (i - 1) >> 1 // parent
      if (this.h[p].dist <= this.h[i].dist) break
      ;[this.h[p], this.h[i]] = [this.h[i], this.h[p]]
      i = p
    }
  }

  // root pe last item rakha tha, jab tak bachon se bara hai neeche utaro
  #down(i) {
    const n = this.h.length
    while (true) {
      let smallest = i
      const l = 2 * i + 1
      const r = 2 * i + 2
      if (l < n && this.h[l].dist < this.h[smallest].dist) smallest = l
      if (r < n && this.h[r].dist < this.h[smallest].dist) smallest = r
      if (smallest === i) break
      ;[this.h[smallest], this.h[i]] = [this.h[i], this.h[smallest]]
      i = smallest
    }
  }
}