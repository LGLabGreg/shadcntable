export interface Book {
  id: string
  title: string
  author: string
  year: number
}

export const books: Book[] = [
  ['Emma', 'Jane Austen', 1815],
  ['Persuasion', 'Jane Austen', 1817],
  ['Middlemarch', 'George Eliot', 1871],
  ['Silas Marner', 'George Eliot', 1861],
  ['Dracula', 'Bram Stoker', 1897],
  ['Frankenstein', 'Mary Shelley', 1818],
  ['Walden', 'Henry David Thoreau', 1854],
  ['Moby-Dick', 'Herman Melville', 1851],
  ['Jane Eyre', 'Charlotte Brontë', 1847],
  ['Villette', 'Charlotte Brontë', 1853],
  ['Bleak House', 'Charles Dickens', 1853],
  ['Hard Times', 'Charles Dickens', 1854],
].map(([title, author, year], index) => ({
  id: String(index + 1),
  title: String(title),
  author: String(author),
  year: Number(year),
}))

export const getBookId = (book: Book) => book.id
