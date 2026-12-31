/**
 * The same sentences in classical and reformed spelling.
 *
 * NOT YET CHECKED BY A FLUENT READER. These were written to exercise the converter;
 * please correct any sentence that is wrong before relying on it.
 *
 * `ambiguous` lists reformed words that have several classical spellings, so the
 * add-in must ask about them instead of choosing.
 */
export interface SentencePair {
  classical: string;
  reformed: string;
  ambiguous?: string[];
}

export const sentences: SentencePair[] = [
  {
    classical: "Բոլոր մարդիկ ծնւում են ազատ եւ հաւասար իրենց արժանապատւութեամբ ու իրաւունքներով։",
    reformed: "Բոլոր մարդիկ ծնվում են ազատ և հավասար իրենց արժանապատվությամբ ու իրավունքներով։",
  },
  {
    classical: "Երեւանը Հայաստանի մայրաքաղաքն է։",
    reformed: "Երևանը Հայաստանի մայրաքաղաքն է։",
  },
  {
    classical: "Արեւը ծագեց, եւ լոյսը լցուեց սենեակը։",
    reformed: "Արևը ծագեց, և լույսը լցվեց սենյակը։",
  },
  {
    classical: "Իմ քոյրը գիրք է կարդում, իսկ եղբայրս՝ նամակ գրում։",
    reformed: "Իմ քույրը գիրք է կարդում, իսկ եղբայրս՝ նամակ գրում։",
  },
  {
    classical: "Հայերէն լեզուն մեր ժողովուրդի հարստութիւնն է։",
    reformed: "Հայերեն լեզուն մեր ժողովուրդի հարստությունն է։",
    ambiguous: ["լեզուն"],
  },
  {
    classical: "Ինչպէ՞ս ես, բարեկամ։",
    reformed: "Ինչպե՞ս ես, բարեկամ։",
  },
  {
    classical: "Գիւղի աղբիւրի ջուրը սառն է։",
    reformed: "Գյուղի աղբյուրի ջուրը սառն է։",
  },
  {
    classical: "Ձիւնը ծածկեց դաշտերը, եւ ձմեռը սկսուեց։",
    reformed: "Ձյունը ծածկեց դաշտերը, և ձմեռը սկսվեց։",
  },
  {
    classical: "Նրա յոյսը մեծ է, բայց ուժը՝ փոքր։",
    reformed: "Նրա հույսը մեծ է, բայց ուժը՝ փոքր։",
    ambiguous: ["ուժը"],
  },
  {
    classical: "Պատմութիւնը մեզ շատ բան է սովորեցնում։",
    reformed: "Պատմությունը մեզ շատ բան է սովորեցնում։",
    ambiguous: ["մեզ"],
  },
  {
    classical: "Սեւ ամպերը ծածկեցին երկինքը։",
    reformed: "Սև ամպերը ծածկեցին երկինքը։",
  },
  {
    classical: "Եւ այսպէս աւարտուեց հէքիաթը։",
    reformed: "Եվ այսպես ավարտվեց հեքիաթը։",
  },
];
