// العدد مع معدوده: forms = [مفرد، مثنى، جمع (3-10)، تمييز مفرد (11 فأكثر)]
export const countAr = (n, [one, two, few, many]) => {
  if (n === 1) return one;
  if (n === 2) return two;
  const lastTwo = n % 100;
  return `${n} ${lastTwo >= 3 && lastTwo <= 10 ? few : many}`;
};
