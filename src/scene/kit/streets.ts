import type { Pt } from '../../shared/geometry.ts';
import type { Wall } from '../walls.ts';

/** The middle of Saad Zaghloul Street, from its west end. The same line as way/29230136 in OSM. */
export const SAAD: readonly Pt[] = [
  [-266.61, 251.74], [-265.78, 251.57], [-219.02, 240.62], [-198.28, 234.55], [-188.67, 230.66], [-182.03, 226.65], [-154.52, 203.49], [-108.47, 158.32],
  [-94.56, 144], [-82.1, 131.19], [-30.97, 76.27], [4.8, 35.7], [47.61, -13.92], [65.84, -34.62], [74.32, -43.04], [83.22, -51.65],
];

/** The middle of Nabi Daniel Street, from the south edge of the map toward the sea. The same line as way/25380975, way/1283326434 and way/1283326435 in OSM. */
export const NABI_DANIEL: readonly Pt[] = [
  [129.77, 478.68], [123.69, 462.1], [109.21, 422.88], [88.9, 368.6], [77.55, 340.33], [72.31, 327.34], [68.31, 317.07], [58.24, 291.54], [43.54, 255.35],
  [4.53, 158], [-11.03, 118.68], [-24.87, 83.61], [-27.18, 80.09], [-30.97, 76.27],
  [-59.29, 52.59], [-67.43, 45], [-71.27, 39.54], [-74.93, 31.6], [-76.92, 23.1], [-78.94, 15.63], [-80.66, 10.83], [-81.88, 7.94], [-82.63, 6.27], [-117.5, -74.34], [-121.74, -83.87],
];

/**
 * The middle of Mohamed Talaat Noaman Street, from Saad Zaghloul Street toward the sea. The same line as way/97409669 and way/97409640 in OSM,
 * which end on the two sides of El Ghorfa El Togaria Street, 9.4 m apart.
 */
export const TALAAT_NOAMAN: readonly Pt[] = [
  [-82.1, 131.19], [-112.43, 100.41], [-136.59, 76.73], [-144.71, 72.97], [-146.96, 70.89], [-148.98, 68.58], [-150.76, 66.09], [-158.4, 44.74],
  [-161.02, 35.76], [-191.89, -47.18], [-195.23, -55.89],
];

/** The middle of Dr Hassan Fadaly Street, from Nabi Daniel Street to the east. The same line as way/178199821 in OSM. */
export const HASSAN_FADALY: readonly Pt[] = [
  [-11.03, 118.68], [19.26, 100.69], [33.01, 92.52], [36.14, 90.66], [62.05, 75.26], [71.34, 69.75], [93.19, 56.77], [112.33, 45.4], [152.11, 21.76],
];

/** Walls that get the building kit by rule: how many meters along the street their middle is, and the building. */
type Walls = readonly (readonly [along: number, id: string])[];
/** The six houses in street.ts are not here. */
const ON_SAAD: Walls = [
  [5, 'gob/8G3F5VXW+7R4F'], [12, 'gob/8G3F5VXW+7V7C'], [19, 'way/916734846'], [25, 'gob/8G3F5VXW+8W29'], [38, 'gob/8G3F5VXW+7XMW'],
  [55, 'way/1071216959'], [64, 'way/1050646523'], [91, 'way/1050646523'], [113, 'way/1050646523'], [118, 'way/1050646522'],
  [144, 'way/1050646525'], [145, 'way/1071216956'], [167, 'way/1050646526'], [167, 'way/1071216957'], [180, 'way/1050646526'],
  [193, 'way/1287095285'], [315, 'gen/way/1283326434/3/r/28'], [331, 'way/1275993678'], [347, 'gen/way/29230136/11/r/40'],
  [362, 'way/1051627085'], [368, 'gob/8G3F5WX2+X326'], [377, 'way/263558576'], [382, 'gob/8G3F6W22+23MW'], [391, 'gob/8G3F6W22+23MW'],
  [396, 'gob/8G3F6W22+3446'], [402, 'gob/8G3F6W22+34M8'], [404, 'way/263558577'], [407, 'gob/8G3F6W22+4485'], [412, 'gob/8G3F6W22+4485'],
  [446, 'way/559460421'], [459, 'gen/way/29230136/14/r/4'],
  [339, 'gen/way/178199809/1/l/30'], [430, 'gen/way/178199827/4/r/58'], [408, 'gen/way/178199827/4/l/54'],
];
/** One side of the street, and then the other, so that neighbors have numbers that follow each other. */
const ON_NABI_DANIEL: Walls = [
  [32, 'way/1050090373'], [77, 'gob/8G3F5WW2+MC8Q'], [101, 'gob/8G3F5WW2+P9XW'], [133, 'gob/8G3F5WW2+V97X'], [156, 'gob/8G3F5WW2+W8JM'],
  [174, 'gen/way/234941312/1/l/10'], [191, 'gob/8G3F5WX2+373Q'], [216, 'way/1115210205'], [254, 'gob/8G3F5WX2+76MW'],
  [275, 'gen/way/1283326434/1/r/26'], [292, 'gen/way/1283326434/1/r/45'], [325, 'gen/way/1283326434/1/r/76'], [370, 'way/655976365'],
  [405, 'gen/way/1283326434/3/r/8'], [423, 'gen/way/1283326434/3/r/28'], [456, 'way/1275993678'], [8, 'way/1050090374'], [37, 'gob/8G3F5WW2+GC2C'],
  [49, 'gob/8G3F5WW2+G9M9'], [69, 'way/1162853379'], [78, 'way/1162853380'], [132, 'way/1162853376'], [159, 'gob/8G3F5WW2+W67F'],
  [191, 'gob/8G3F5WX2+25JC'], [195, 'gob/8G3F5WX2+25JC'], [209, 'gob/8G3F5WX2+34P8'], [215, 'gob/8G3F5WX2+34P8'], [223, 'gob/8G3F5WX2+44MM'],
  [228, 'gob/8G3F5WX2+44MM'], [253, 'way/1050646543'], [269, 'gen/way/1283326434/1/l/22'], [283, 'gen/way/1283326434/1/l/37'],
  [338, 'gen/way/1283326434/1/l/90'], [355, 'gen/way/1283326434/2/l/4'], [369, 'gen/way/1283326434/2/l/18'], [382, 'gen/way/1283326434/2/l/32'],
  [455, 'way/1050646528'], [550, 'way/1008650744'], [308, 'gen/way/1283326434/1/r/61'], [408, 'way/1275993677'],
];
const ON_TALAAT_NOAMAN: Walls = [
  [54, 'way/1328553978'], [67, 'way/1328553978'], [101, 'way/1050646536'], [141, 'gen/way/687668605/9/r/0'], [159, 'gen/way/97409640/1/l/24'], [191, 'way/1306905710'],
  [24, 'way/1275993679'], [59, 'way/1113132942'], [103, 'way/649207650'], [154, 'way/1050646530'], [182, 'gen/way/97409640/1/r/48'], [197, 'gen/way/97409640/1/r/61'],
];
const ON_HASSAN_FADALY: Walls = [
  [11, 'gen/way/1283326434/3/r/8'], [28, 'gen/way/178199821/1/l/18'], [45, 'gob/8G3F5WX2+R28V'], [70, 'gob/8G3F5WX2+V469'], [104, 'way/1050646546'],
  [133, 'gob/8G3F5WX2+X969'], [153, 'gob/8G3F5WX2+XCV9'], [166, 'gob/8G3F6W22+2FFH'], [176, 'gen/way/42316059/14/r/4'],
  [19, 'way/655976365'], [41, 'gen/way/1434536438/1/r/0'], [61, 'gen/way/1434536438/1/l/0'], [73, 'gen/way/178199821/4/r/12'], [82, 'gob/8G3F5WX2+Q6WC'],
  [147, 'gob/8G3F5WX2+VFP8'],
];

/** The streets with the kit. A new one goes at the end, because the places in these lists give the walls their stains. */
export const STREETS: readonly { name: string; line: readonly Pt[]; walls: Walls }[] = [
  { name: 'Saad Zaghloul Street', line: SAAD, walls: ON_SAAD },
  { name: 'Nabi Daniel Street', line: NABI_DANIEL, walls: ON_NABI_DANIEL },
  { name: 'Mohamed Talaat Noaman Street', line: TALAAT_NOAMAN, walls: ON_TALAAT_NOAMAN },
  { name: 'Dr Hassan Fadaly Street', line: HASSAN_FADALY, walls: ON_HASSAN_FADALY },
];

/**
 * Side walls of corner houses on these streets, as the middle of the wall and the building. They look at a side street, but you see nearly all of
 * them from the street of the front, so they get the same kit, doors, colors and wear as the front. New ones go at the end, because the place gives the stains.
 * Where a house has a low part in front of a tall one, two walls stand back to back. Then the place lies 0.3 m in front of the one that is meant.
 */
export const SIDES: readonly (readonly [x: number, z: number, id: string])[] = [
  [-155.4, 234.3, 'way/1050646522'], [-165.1, 229.3, 'way/1050646522'], [-168.5, 188.4, 'way/1050646523'], [-219.7, 219.0, 'way/1050646523'],
  [-171.8, 178.7, 'way/1050646525'], [-128.7, 141.3, 'way/1050646526'], [-198.7, 247.8, 'way/1071216959'], [-204.6, 269.8, 'way/1071216959'],
  [-226.4, 267.3, 'way/1071216959'], [-78.6, 160.9, 'way/1287095285'], [-237.2, 276.7, 'way/916734846'], [-264.8, 263.0, 'way/916734846'],
  [-82.8, 149.9, 'gen/way/29230136/9/r/4'], [-3.3, 76.9, 'gen/way/1283326434/3/r/28'], [0.2, 67.8, 'gen/way/178199809/1/l/30'], [14.4, 60.3, 'gen/way/178199809/1/l/30'],
  [63.4, -1.5, 'gen/way/178199827/4/r/58'], [72.0, -6.7, 'gen/way/178199827/4/r/58'], [57.6, 8.2, 'gen/way/178199827/4/l/54'], [10.9, 43.9, 'gen/way/29230136/11/r/40'],
  [3.0, 52.9, 'gen/way/29230136/11/r/40'], [84.3, -38.8, 'gen/way/29230136/14/r/4'], [75.7, -30.3, 'gen/way/29230136/14/r/4'], [22.2, 26.4, 'gob/8G3F6W22+23MW'],
  [26.0, 27.6, 'gob/8G3F6W22+23MW'], [-227.7, 228.2, 'gob/8G3F5VXW+7XMW'], [-264.7, 234.7, 'gob/8G3F5VXW+7R4F'], [-266.6, 238.7, 'gob/8G3F5VXW+7R4F'],
  [19.1, 48.8, 'gob/8G3F5WX2+X326'], [35.1, 38.7, 'gob/8G3F5WX2+X326'], [49.5, -1.7, 'gob/8G3F6W22+4485'], [47.2, 3.6, 'gob/8G3F6W22+4485'],
  [30.2, -24.7, 'way/263558577'], [35.1, -33.3, 'way/559460421'], [61.1, -62.4, 'way/559460421'], [-230.3, 220.1, 'gob/8G3F5VXW+8W29'], [46, 21.6, 'gob/8G3F6W22+3446'],
  [-0.3, -16.4, 'way/263558576'], [11.2, -5.3, 'way/263558576'], [18.9, -36, 'way/263558577'], [12.2, -6.1, 'way/263558577'], [35.2, 25.6, 'gob/8G3F6W22+23MW'],
  // The rounded corners of Le Metropole, between its front and its sides.
  [47.1, -23.6, 'way/559460421'], [71.8, -49.9, 'way/559460421'],
  // Walls behind a second corner of these houses, which you see from other streets.
  [-137.1, 227.1, 'way/1050646522'], [-179.9, 184.1, 'way/1050646523'], [-203.7, 198.2, 'way/1050646523'], [-170.3, 154, 'way/1050646525'],
  [-149.6, 136.3, 'way/1050646526'], [-67.6, 66.8, 'way/1050646528'], [-87, 85, 'way/1050646529'], [-6, 18, 'way/1051627085'], [-120, 209.2, 'way/1071216956'],
  [-103.5, 194.2, 'way/1071216957'], [-221.9, 286.9, 'way/1071216959'], [-30.9, 128.2, 'way/1275993677'], [-39.3, 29.4, 'way/1275993678'],
  [-101.7, 97, 'way/1275993679'], [-62.9, 152.1, 'way/1284300574'], [-83.6, 177.3, 'way/1287095285'], [-7.4, -5.2, 'way/263558576'],
  [-18.3, 2.2, 'way/263558576'], [-11.6, -9.2, 'way/263558576'], [12.1, -24.4, 'way/263558577'], [0.9, -17.4, 'way/263558577'], [7.3, -29.1, 'way/263558577'],
  [-256.6, 299.2, 'way/916734846'], [-73.2, 150.8, 'gen/way/29230136/9/r/4'], [32.6, 53.3, 'gob/8G3F5WX2+X326'], [-248.6, 220.1, 'gob/8G3F5VXW+8W29'],
  [43.3, 21.2, 'gob/8G3F6W22+3446'],
  // The back of the tower, which shows above the roofs from farther away.
  [-50.7, 149.9, 'way/1284300574'],
  // Side walls of corner houses on Nabi Daniel Street.
  [-97.9, 1.4, 'way/1008650744'], [-109.6, 8.2, 'way/1008650744'], [-121.4, -26, 'way/1008650744'], [-109.2, -29.3, 'way/1008650744'],
  [147.5, 465.7, 'way/1050090373'], [127.8, 417.5, 'way/1050090373'], [109.8, 463.5, 'way/1050090374'], [123, 477.3, 'way/1050090374'],
  [21.2, 246.4, 'way/1050646543'], [28.5, 258.8, 'way/1050646543'], [73.8, 283.3, 'way/1115210205'], [63.5, 257.2, 'way/1115210205'],
  [57, 353.6, 'way/1162853376'], [66.4, 375.2, 'way/1162853376'], [98.8, 419.6, 'way/1162853379'], [98.6, 423.1, 'way/1162853379'],
  [95.5, 427.6, 'way/1162853379'], [90.2, 404.6, 'way/1162853380'], [82.8, 407.9, 'way/1162853380'], [19.2, 141.1, 'way/655976365'],
  [20.4, 161.4, 'gen/way/1283326434/1/r/76'], [-6.2, 159.6, 'gen/way/1283326434/1/l/90'], [0.2, 175.3, 'gen/way/1283326434/1/l/90'],
  [-8.6, 158.9, 'gen/way/1283326434/2/l/4'], [23.7, 239.6, 'gen/way/1283326434/1/l/22'], [12.8, 213.6, 'gen/way/1283326434/1/l/37'],
  [75.9, 305.7, 'gen/way/234941312/1/l/10'], [82, 313.7, 'gen/way/234941312/1/l/10'], [105.4, 356.9, 'gob/8G3F5WW2+V97X'], [97.5, 336, 'gob/8G3F5WW2+V97X'],
  [98.6, 435.7, 'gob/8G3F5WW2+G9M9'], [68, 239.2, 'gob/8G3F5WX2+76MW'], [41.2, 281.2, 'gob/8G3F5WX2+34P8'], [78.3, 299.3, 'gob/8G3F5WX2+373Q'],
  [74.4, 289.6, 'gob/8G3F5WX2+373Q'], [44.2, 276.4, 'gob/8G3F5WX2+44MM'], [37.2, 266.9, 'gob/8G3F5WX2+44MM'], [101.4, 368.4, 'gob/8G3F5WW2+P9XW'],
  [53.8, 304.9, 'gob/8G3F5WX2+25JC'], [45.3, 303.3, 'gob/8G3F5WX2+25JC'], [47.4, 295.4, 'gob/8G3F5WX2+25JC'], [51.6, 296.6, 'gob/8G3F5WX2+25JC'],
  [87.3, 330.8, 'gob/8G3F5WW2+W8JM'], [83.4, 324.6, 'gob/8G3F5WW2+W8JM'], [116.4, 414.1, 'gob/8G3F5WW2+MC8Q'], [124.5, 410.4, 'gob/8G3F5WW2+MC8Q'],
  [63.7, 329.2, 'gob/8G3F5WW2+W67F'], [66.2, 337.3, 'gob/8G3F5WW2+W67F'], [111.6, 450.8, 'gob/8G3F5WW2+GC2C'], [105.3, 451.2, 'gob/8G3F5WW2+GC2C'],
  // Side walls of corner houses on Mohamed Talaat Noaman and Dr Hassan Fadaly streets.
  [-162.9, 73.6, 'way/1050646536'], [-170.1, 55, 'way/1050646536'], [75.1, 31.2, 'way/1050646546'], [51.8, 50.4, 'way/1050646546'],
  [-130.4, 77.7, 'way/1113132942'], [-123.3, 72.6, 'way/1113132942'], [-106.6, 91.5, 'way/1113132942'], [-206.7, -39.5, 'way/1306905710'],
  [-126.6, 106.8, 'way/1328553978'], [-145.7, 88.6, 'way/1328553978'], [-116.6, 55, 'way/649207650'], [-132.8, 62.5, 'way/649207650'],
  [-134.2, 41.5, 'way/649207650'], [136.8, 15.4, 'gen/way/42316059/14/r/4'], [139.5, 19.7, 'gen/way/42316059/14/r/4'],
  [133.9, 25.2, 'gen/way/42316059/14/r/4'], [129.7, 22.4, 'gen/way/42316059/14/r/4'], [-180, 33.5, 'gen/way/687668605/9/r/0'],
  [-182.2, -38.6, 'gen/way/97409640/1/r/61'], [-175.2, -42.4, 'gen/way/97409640/1/r/61'], [36.9, 105.9, 'gen/way/1434536438/1/r/0'],
  [24.9, 113.1, 'gen/way/1434536438/1/r/0'], [42.9, 102.3, 'gen/way/1434536438/1/l/0'], [-186.3, 3.6, 'gen/way/97409640/1/l/24'],
  [92.3, 44.6, 'gob/8G3F5WX2+X969'], [103.1, 38.5, 'gob/8G3F5WX2+X969'], [32.2, 73.5, 'gob/8G3F5WX2+V469'], [49.4, 63.1, 'gob/8G3F5WX2+V469'],
  [111.3, 34.6, 'gob/8G3F5WX2+XCV9'], [119.3, 29.9, 'gob/8G3F5WX2+XCV9'], [124.7, 83.2, 'gob/8G3F5WX2+VFP8'], [114.4, 71.1, 'gob/8G3F5WX2+VFP8'],
  [24.4, 78.2, 'gob/8G3F5WX2+R28V'], [127.1, 23.3, 'gob/8G3F6W22+2FFH'], [124, 26.2, 'gob/8G3F6W22+2FFH'],
  // Walls behind a second corner of the houses on these three streets, which you see from other streets. The ones seen from the longest stretch come first.
  [-212.4, -14.9, 'way/1306905710'], [-178.1, 67.2, 'way/1050646536'], [-144.5, 104.3, 'way/1328553978'], [84.3, 291.3, 'gob/8G3F5WX2+373Q'],
  [-121.2, 11.4, 'way/1008650744'], [83.9, 305.9, 'gen/way/234941312/1/l/10'], [34.1, 114.8, 'gen/way/1434536438/1/r/0'],
  [91.4, 444.5, 'gob/8G3F5WW2+G9M9'], [-128.1, -4.3, 'way/1008650744'], [45.8, 372.1, 'way/1162853376'], [51.3, 104.6, 'gen/way/1434536438/1/l/0'],
  [77.6, 266.1, 'way/1115210205'], [95.9, 447.2, 'gob/8G3F5WW2+G9M9'], [112.6, 27.5, 'gob/8G3F5WX2+XCV9'], [94.6, 36, 'gob/8G3F5WX2+X969'],
  [149.2, 436.9, 'way/1050090373'], [100.1, 470.2, 'way/1050090374'], [69.9, 93, 'gob/8G3F5WX2+Q6WC'], [44.1, 362, 'way/1162853376'],
  [51.1, 380.3, 'way/1162853376'], [61.4, 334.4, 'gob/8G3F5WW2+W67F'], [59.4, 94.5, 'gen/way/178199821/4/r/12'], [43.9, 364.3, 'way/1162853376'],
  [83.1, 420.6, 'way/1162853379'], [86.6, 423.7, 'way/1162853379'], [88.8, 429, 'way/1162853379'], [13.3, 235.7, 'gen/way/1283326434/1/l/22'],
];

/** Walls of corner houses that are in sight, but keep their old front. Places as in SIDES. */
export const SIDES_LEFT_OUT: readonly (readonly [x: number, z: number, id: string, why: string])[] = [
  [36.9, -59.9, 'way/559460421', 'Le Metropole waits for an answer from Mostafa, see docs/backlog.md'],
  [24.8, -44.8, 'way/559460421', 'The same'],
  [49.7, -72.5, 'way/559460421', 'The same'],
  [-61.6, 139.6, 'way/1284300574', 'The tall part of the tower. The front part hides its lower 40 m'],
  [28.8, 27.4, 'gob/8G3F6W22+23MW', 'It is 2.4 m wide, and the kit is for walls from 2.5 m'],
  [87.3, 321.7, 'gob/8G3F5WW2+W8JM', 'It is 2.4 m wide, and the kit is for walls from 2.5 m'],
  [94.4, 446.6, 'gob/8G3F5WW2+G9M9', 'It is 2.2 m wide, and the kit is for walls from 2.5 m'],
  [96.5, 420.9, 'way/1162853379', 'A strip 1.7 m wide, without windows'],
  [-99, 4.1, 'way/1008650744', 'A strip 1.5 m wide, without windows'],
  [-143.8, 66.7, 'way/649207650', 'It is 2.4 m wide, and the kit is for walls from 2.5 m'],
  [86.6, 50.4, 'way/1050646546', 'It is 2.4 m wide, and the kit is for walls from 2.5 m'],
  [-142.1, 22.3, 'way/1050646530', 'The building of the Triomphe Hotel waits for an answer from Mostafa, see docs/backlog.md'],
  [-155.3, 26.2, 'way/1050646530', 'The same'],
  [-129.8, 16.3, 'way/1050646530', 'The same'],
  [-135.2, -2.3, 'way/1050646530', 'The same'],
  [-142.8, -20.2, 'way/1050646530', 'The same'],
  [122.8, 81.8, 'gob/8G3F5WX2+VFP8', 'It is 1.5 m wide, and the kit is for walls from 2.5 m'],
  [97.1, 460.3, 'way/1050090374', 'It is 2.3 m wide, and the kit is for walls from 2.5 m'],
  [48.6, 29.8, 'way/1050646546', 'It is 1.5 m wide, and the kit is for walls from 2.5 m'],
  // The map has room for 75,000 plain boxes, as front.test.ts counts them, and these walls would take it over.
  [7.1, 222.9, 'gen/way/1283326434/1/l/37', 'You see it from 30 m of street only, and there is no room for more boxes'],
  [37.7, 274.1, 'gob/8G3F5WX2+44MM', 'You see it from 24 m of street only, and there is no room for more boxes'],
  [34.6, 57.5, 'gob/8G3F5WX2+V469', 'You see it from 21 m of street only, and there is no room for more boxes'],
  [88.7, 424.7, 'way/1162853379', 'You see it from 21 m of street only, and there is no room for more boxes'],
  [-8.8, 169.8, 'gen/way/1283326434/1/l/90', 'You see it from 18 m of street only, and there is no room for more boxes'],
  [3.8, 89.8, 'gen/way/178199821/1/l/18', 'You see it from 18 m of street only, and there is no room for more boxes'],
  [-132.9, -20.8, 'way/1008650744', 'You see it from 15 m of street only, and there is no room for more boxes'],
  [-190.9, 13.3, 'gen/way/97409640/1/l/24', 'You see it from 12 m of street only, and there is no room for more boxes'],
  [50.5, 214.3, 'gen/way/1283326434/1/r/26', 'You see it from 9 m of street only, and there is no room for more boxes'],
  [37.4, 184.4, 'gen/way/1283326434/1/r/61', 'You see it from 9 m of street only, and there is no room for more boxes'],
  [32.7, 167.3, 'gen/way/1283326434/1/r/76', 'You see it from 9 m of street only, and there is no room for more boxes'],
  [39.5, 200.2, 'gen/way/1283326434/1/r/45', 'You see it from 6 m of street only, and there is no room for more boxes'],
  [130.2, 82.7, 'gob/8G3F5WX2+VFP8', 'You see it from 6 m of street only, and there is no room for more boxes'],
  [140.4, 75.5, 'gob/8G3F5WX2+VFP8', 'You see it from 6 m of street only, and there is no room for more boxes'],
  [50.9, 25.8, 'way/1050646546', 'You see it from 6 m of street only, and there is no room for more boxes'],
  [53.3, 22.4, 'way/1050646546', 'You see it from 6 m of street only, and there is no room for more boxes'],
  [55.6, 19.7, 'way/1050646546', 'You see it from 6 m of street only, and there is no room for more boxes'],
  [-23.1, 128.1, 'gen/way/1283326434/2/l/32', 'You see it from 3 m of street only, and there is no room for more boxes'],
  [-18.8, 155.4, 'gen/way/1283326434/2/l/4', 'You see it from 3 m of street only, and there is no room for more boxes'],
  [50, 27.8, 'way/1050646546', 'You see it from 3 m of street only, and there is no room for more boxes'],
];

/** Houses on these streets that keep their old front, and why. */
export const LEFT_OUT: ReadonlyMap<string, string> = new Map([
  ['way/1050646527', 'The Chicurel Building is only seen from far away in the photos, so it stays as it is. See docs/reference/kit.md'],
  ['way/1051627084', 'It has one floor, and the kit is for the floors above the shops'],
  ['gob/8G3F5WW2+PF7V', 'It stands 19 m from the middle of Nabi Daniel Street, far behind the houses beside it'],
  ['way/1162853381', 'It has one floor, and the kit is for the floors above the shops'],
  ['gen/way/178199821/5/r/2', 'It has one floor, and the kit is for the floors above the shops'],
  ['gob/8G3F5WX2+V878', 'It has one floor, and the kit is for the floors above the shops'],
  ['gen/way/178199821/8/r/20', 'It has one floor, and the kit is for the floors above the shops'],
  ['way/1262955454', 'Only a strip of it, 2.6 m wide, stands on Mohamed Talaat Noaman Street, so it stays as it is'],
  ['way/1104033793', 'The Chamber of Commerce has columns and no windows, balconies or shops'],
  ['way/1113132943', 'The balconies of the New Capry Hotel run around its corner, and the kit has none like that'],
  ['way/110658142', 'The Cecil Hotel has balconies and window heads of its own, made from its photos, in landmarks.ts'],
]);

type Side = Pick<Wall, 'a' | 'dir' | 'normal' | 'length'>;
/** Walls farther from the middle of the street look at another one. */
const HALF_STREET = 15.5;

/** Where a wall stands on a street: meters from its start, and which side. Nothing if it doesn't look at it. */
export function placeOn(line: readonly Pt[], { a, dir, normal, length }: Side, reach = HALF_STREET): { along: number; side: 1 | -1 } | null {
  const [x, z] = [a[0] + (dir[0] * length) / 2, a[1] + (dir[1] * length) / 2];
  let best: { along: number; side: 1 | -1; far: number } | null = null;
  let run = 0;
  for (const [i, end] of line.entries()) {
    const start = line[i - 1];
    if (!start) continue;
    const part = Math.hypot(end[0] - start[0], end[1] - start[1]);
    const [ux, uz] = [(end[0] - start[0]) / part, (end[1] - start[1]) / part];
    const along = (x - start[0]) * ux + (z - start[1]) * uz;
    const off = (z - start[1]) * ux - (x - start[0]) * uz;
    const facing = normal[1] * ux - normal[0] * uz;
    if (along > -2 && along < part + 2 && Math.abs(off) < reach && facing * off < 0 && Math.abs(facing) > 0.85 && (!best || Math.abs(off) < best.far)) {
      best = { along: run + along, side: off > 0 ? 1 : -1, far: Math.abs(off) };
    }
    run += part;
  }
  return best && { along: best.along, side: best.side };
}

/** Whether a wall is the one at a place in SIDES: its middle is there, and the place isn't behind it. */
export function isAt([x, z, known]: readonly [x: number, z: number, id: string, ...unknown[]], id: string, { a, dir, normal, length }: Side): boolean {
  const [dx, dz] = [x - a[0] - (dir[0] * length) / 2, z - a[1] - (dir[1] * length) / 2];
  return known === id && Math.hypot(dx, dz) < 0.5 && dx * normal[0] + dz * normal[1] > -0.15;
}

const ALL = STREETS.flatMap(({ line, walls }) => walls.map(([along, id]) => ({ line, along, id })));
const IDS: ReadonlySet<string> = new Set([...ALL.map(({ id }) => id), ...SIDES.map(([, , id]) => id)]);

/** The place of a wall in the lists, or -1. A building can have more than one wall on the street. Side walls come after all streets. */
export function wallNumber(id: string, wall: Side): number {
  if (!IDS.has(id)) return -1;
  const onStreet = ALL.findIndex((known) => {
    const here = known.id === id ? placeOn(known.line, wall) : null;
    return here !== null && Math.abs(known.along - here.along) < 3;
  });
  if (onStreet >= 0) return onStreet;
  const side = SIDES.findIndex((place) => isAt(place, id, wall));
  return side < 0 ? -1 : ALL.length + side;
}

/** The place of a building's first wall in the lists. It gives all its walls the same doors, roof edge and wear. */
export function firstNumber(id: string): number {
  const onStreet = ALL.findIndex((known) => known.id === id);
  return onStreet >= 0 ? onStreet : ALL.length + SIDES.findIndex(([, , known]) => known === id);
}
