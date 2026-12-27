// Splits letters from their accents and drops the accents, so "sao" is found in "São".
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')

/** Whether the text has what someone is looking for, anywhere in it. Nothing is in all. */
export const has = (text: string, wanted: string) => plain(text).includes(plain(wanted).trim())
