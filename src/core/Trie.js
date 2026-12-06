export class Trie {
  constructor() {
    this.root = { children: new Map(), ids: new Set() }
  }

  // word insert karo; raaste ke har node par jagah ki id rakho
  insert(word, id) {
    let node = this.root
    for (const ch of word) {
      if (!node.children.has(ch)) {
        node.children.set(ch, { children: new Map(), ids: new Set() })
      }
      node = node.children.get(ch)
      node.ids.add(id) // is prefix wali saari jagahein
    }
  }

  // prefix tak chalo, wahan ki ids wapas karo
  search(prefix) {
    let node = this.root
    for (const ch of prefix) {
      node = node.children.get(ch)
      if (!node) return new Set() // prefix hi nahi mila
    }
    return node.ids
  }
}