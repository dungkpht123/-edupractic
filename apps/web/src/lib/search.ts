/** Lower case without Vietnamese marks, so "toan" finds "Toán". */
export const plainText = (text: string) => text.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
