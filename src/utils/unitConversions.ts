export type UnitCategoryId = 'length' | 'area' | 'volume' | 'mass' | 'temperature' | 'speed' | 'time' | 'pressure' | 'force'

// Keep option text identical during static generation and browser hydration.
const languages = ['en', 'zh', 'ja', 'ko', 'fr', 'ru', 'es']
type UnitNames = [en: string, zh: string, ja: string, ko: string, fr: string, ru: string, es: string]

export interface UnitDefinition {
  category: UnitCategoryId
  id: string
  symbol: string
  factor: number
  names: UnitNames
}

function category(id: UnitCategoryId, defaults: readonly [string, string], rows: [id: string, symbol: string, factor: number, ...names: UnitNames][]) {
  const units: UnitDefinition[] = rows.map(([unitId, symbol, factor, ...names]) => ({ category: id, id: unitId, symbol, factor, names }))
  return { id, defaults, units }
}

// International inch, foot, avoirdupois pound and nautical mile, per NIST SP 811 Appendix B.
// https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors
const inch = 0.0254
const foot = 0.3048
const yard = 0.9144
const mile = 1609.344
const nauticalMile = 1852
const pound = 0.45359237
const standardGravity = 9.80665
// Conventional pound-force under standard gravity, NIST SP 811 Appendix B, footnote 23.
const poundForce = pound * standardGravity
// US liquid gallon = 231 cubic international inches. UK imperial gallon = 4.54609 litres.
// https://nvlpubs.nist.gov/nistpubs/hb/2026/NIST.HB.44-2026.pdf
// https://www.legislation.gov.uk/ukpga/1985/72/schedule/1
const usGallon = 3.785411784
const ukGallon = 4.54609

export const unitCategories = [
  category('length', ['m', 'ft'], [
    ['mm', 'mm', 0.001, 'Millimeter', '毫米', 'ミリメートル', '밀리미터', 'Millimètre', 'Миллиметр', 'Milímetro'],
    ['cm', 'cm', 0.01, 'Centimeter', '厘米', 'センチメートル', '센티미터', 'Centimètre', 'Сантиметр', 'Centímetro'],
    ['m', 'm', 1, 'Meter', '米', 'メートル', '미터', 'Mètre', 'Метр', 'Metro'],
    ['km', 'km', 1000, 'Kilometer', '千米', 'キロメートル', '킬로미터', 'Kilomètre', 'Километр', 'Kilómetro'],
    ['in', 'in', inch, 'Inch', '英寸', 'インチ', '인치', 'Pouce', 'Дюйм', 'Pulgada'],
    ['ft', 'ft', foot, 'Foot', '英尺', 'フィート', '피트', 'Pied', 'Фут', 'Pie'],
    ['yd', 'yd', yard, 'Yard', '码', 'ヤード', '야드', 'Yard', 'Ярд', 'Yarda'],
    ['mi', 'mi', mile, 'Mile', '英里', 'マイル', '마일', 'Mile', 'Миля', 'Milla'],
    ['nmi', 'nmi', nauticalMile, 'Nautical mile', '海里', '海里', '해리', 'Mille marin', 'Морская миля', 'Milla náutica'],
  ]),
  category('area', ['m2', 'ft2'], [
    ['cm2', 'cm²', 0.0001, 'Square centimeter', '平方厘米', '平方センチメートル', '제곱센티미터', 'Centimètre carré', 'Квадратный сантиметр', 'Centímetro cuadrado'],
    ['m2', 'm²', 1, 'Square meter', '平方米', '平方メートル', '제곱미터', 'Mètre carré', 'Квадратный метр', 'Metro cuadrado'],
    ['km2', 'km²', 1e6, 'Square kilometer', '平方千米', '平方キロメートル', '제곱킬로미터', 'Kilomètre carré', 'Квадратный километр', 'Kilómetro cuadrado'],
    ['ha', 'ha', 10000, 'Hectare', '公顷', 'ヘクタール', '헥타르', 'Hectare', 'Гектар', 'Hectárea'],
    // 15 Chinese mu per hectare. https://www.stats.gov.cn/hd/cjwtjd/202302/t20230207_1902270.html
    ['cn-mu', '亩', 10000 / 15, 'Chinese mu', '中国市亩', '市畝（中国）', '무(중국 시제)', 'Mu chinois', 'Му (Китай)', 'Mu chino'],
    ['in2', 'in²', inch ** 2, 'Square inch', '平方英寸', '平方インチ', '제곱인치', 'Pouce carré', 'Квадратный дюйм', 'Pulgada cuadrada'],
    ['ft2', 'ft²', foot ** 2, 'Square foot', '平方英尺', '平方フィート', '제곱피트', 'Pied carré', 'Квадратный фут', 'Pie cuadrado'],
    ['yd2', 'yd²', yard ** 2, 'Square yard', '平方码', '平方ヤード', '제곱야드', 'Yard carré', 'Квадратный ярд', 'Yarda cuadrada'],
    ['ac', 'ac', 43560 * foot ** 2, 'Acre', '英亩', 'エーカー', '에이커', 'Acre', 'Акр', 'Acre'],
    ['mi2', 'mi²', mile ** 2, 'Square mile', '平方英里', '平方マイル', '제곱마일', 'Mile carré', 'Квадратная миля', 'Milla cuadrada'],
  ]),
  category('volume', ['l', 'us-gal'], [
    ['ml', 'mL', 0.001, 'Milliliter', '毫升', 'ミリリットル', '밀리리터', 'Millilitre', 'Миллилитр', 'Mililitro'],
    ['l', 'L', 1, 'Liter', '升', 'リットル', '리터', 'Litre', 'Литр', 'Litro'],
    ['cm3', 'cm³', 0.001, 'Cubic centimeter', '立方厘米', '立方センチメートル', '세제곱센티미터', 'Centimètre cube', 'Кубический сантиметр', 'Centímetro cúbico'],
    ['m3', 'm³', 1000, 'Cubic meter', '立方米', '立方メートル', '세제곱미터', 'Mètre cube', 'Кубический метр', 'Metro cúbico'],
    ['ft3', 'ft³', 1000 * foot ** 3, 'Cubic foot', '立方英尺', '立方フィート', '세제곱피트', 'Pied cube', 'Кубический фут', 'Pie cúbico'],
    ['us-gal', 'US gal', usGallon, 'US liquid gallon', '美制液体加仑', '米液量ガロン', '미국 액량 갤런', 'Gallon liquide américain', 'Галлон США (жидкостный)', 'Galón líquido estadounidense'],
    ['uk-gal', 'UK gal', ukGallon, 'Imperial gallon (UK)', '英制加仑', '英ガロン', '영국 갤런', 'Gallon impérial', 'Британский галлон', 'Galón imperial británico'],
    ['us-qt', 'US qt', usGallon / 4, 'US liquid quart', '美制液体夸脱', '米液量クォート', '미국 액량 쿼트', 'Quart liquide américain', 'Жидкостная кварта США', 'Cuarto líquido estadounidense'],
    ['uk-qt', 'UK qt', ukGallon / 4, 'Imperial quart (UK)', '英制夸脱', '英クォート', '영국 쿼트', 'Quart impérial', 'Британская кварта', 'Cuarto imperial británico'],
    ['us-pt', 'US pt', usGallon / 8, 'US liquid pint', '美制液体品脱', '米液量パイント', '미국 액량 파인트', 'Pinte liquide américaine', 'Жидкостная пинта США', 'Pinta líquida estadounidense'],
    ['uk-pt', 'UK pt', ukGallon / 8, 'Imperial pint (UK)', '英制品脱', '英パイント', '영국 파인트', 'Pinte impériale', 'Британская пинта', 'Pinta imperial británica'],
    ['us-cup', 'US cup', usGallon / 16, 'US customary cup', '美制传统量杯', '米国慣用カップ', '미국 관용 컵', 'Tasse américaine traditionnelle', 'Традиционная чашка США', 'Taza tradicional estadounidense'],
    ['us-floz', 'US fl oz', usGallon / 128, 'US fluid ounce', '美制液量盎司', '米液量オンス', '미국 액량 온스', 'Once liquide américaine', 'Жидкая унция США', 'Onza líquida estadounidense'],
    ['uk-floz', 'UK fl oz', ukGallon / 160, 'Imperial fluid ounce (UK)', '英制液量盎司', '英液量オンス', '영국 액량 온스', 'Once liquide impériale', 'Британская жидкая унция', 'Onza líquida imperial británica'],
  ]),
  category('mass', ['kg', 'lb'], [
    ['mg', 'mg', 1e-6, 'Milligram', '毫克', 'ミリグラム', '밀리그램', 'Milligramme', 'Миллиграмм', 'Miligramo'],
    ['g', 'g', 0.001, 'Gram', '克', 'グラム', '그램', 'Gramme', 'Грамм', 'Gramo'],
    ['kg', 'kg', 1, 'Kilogram', '千克（公斤）', 'キログラム', '킬로그램', 'Kilogramme', 'Килограмм', 'Kilogramo'],
    ['t', 't', 1000, 'Metric ton', '公吨', 'トン（メートル法）', '미터톤', 'Tonne', 'Метрическая тонна', 'Tonelada métrica'],
    ['oz', 'oz', pound / 16, 'Ounce', '常衡盎司', '常用オンス', '상용 온스', 'Once avoirdupois', 'Унция (авердюпуа)', 'Onza avoirdupois'],
    ['lb', 'lb', pound, 'Pound', '磅', 'ポンド', '파운드', 'Livre', 'Фунт', 'Libra'],
    ['st', 'st', pound * 14, 'Stone', '英石', 'ストーン', '스톤', 'Stone', 'Стоун', 'Stone'],
    // Mainland decimal system (10 liang per jin); regional catty/tael definitions vary.
    // https://www.zhangye.gov.cn/szb/dzdt/zsbx/202307/t20230719_1080462_ghb.html
    ['cn-jin', '市斤', 0.5, 'Jin (mainland China)', '市斤（中国大陆）', '市斤（中国大陸）', '근(중국 본토)', 'Jin de Chine continentale', 'Цзинь (материковый Китай)', 'Jin de China continental'],
    ['cn-liang', '市两', 0.05, 'Liang (mainland China)', '市两（中国大陆）', '市両（中国大陸）', '냥(중국 본토)', 'Liang de Chine continentale', 'Лян (материковый Китай)', 'Liang de China continental'],
    // BSMI CNMV 76 §4.8 specifies 16 Taiwanese taels per catty.
    // https://www.bsmi.gov.tw/wSite/laws/review.jsp?lawId=2c9081fe1cb0bfc1011cb1593d190699
    ['tw-jin', '台斤', 0.6, 'Taiwanese catty (jin)', '台斤（台湾）', '台斤（台湾）', '근(대만)', 'Jin de Taïwan', 'Тайваньский цзинь', 'Jin de Taiwán'],
    ['tw-liang', '台两', 0.0375, 'Taiwanese tael (liang)', '台两（台湾）', '台両（台湾）', '냥(대만)', 'Liang de Taïwan', 'Тайваньский лян', 'Liang de Taiwán'],
  ]),
  category('temperature', ['c', 'f'], [
    ['c', '°C', 1, 'Degree Celsius', '摄氏度', '摂氏', '섭씨', 'Degré Celsius', 'Градус Цельсия', 'Grado Celsius'],
    ['f', '°F', 5 / 9, 'Degree Fahrenheit', '华氏度', '華氏', '화씨', 'Degré Fahrenheit', 'Градус Фаренгейта', 'Grado Fahrenheit'],
    ['k', 'K', 1, 'Kelvin', '开尔文', 'ケルビン', '켈빈', 'Kelvin', 'Кельвин', 'Kelvin'],
  ]),
  category('speed', ['kmh', 'mph'], [
    ['ms', 'm/s', 1, 'Meter per second', '米每秒', 'メートル毎秒', '초속 미터', 'Mètre par seconde', 'Метр в секунду', 'Metro por segundo'],
    ['kmh', 'km/h', 1000 / 3600, 'Kilometer per hour', '千米每小时', 'キロメートル毎時', '시속 킬로미터', 'Kilomètre par heure', 'Километр в час', 'Kilómetro por hora'],
    ['mph', 'mph', mile / 3600, 'Mile per hour', '英里每小时', 'マイル毎時', '시속 마일', 'Mile par heure', 'Миля в час', 'Milla por hora'],
    ['fts', 'ft/s', foot, 'Foot per second', '英尺每秒', 'フィート毎秒', '초속 피트', 'Pied par seconde', 'Фут в секунду', 'Pie por segundo'],
    ['kn', 'kn', nauticalMile / 3600, 'Knot', '节', 'ノット', '노트', 'Nœud', 'Узел', 'Nudo'],
  ]),
  category('time', ['h', 'min'], [
    ['ms', 'ms', 0.001, 'Millisecond', '毫秒', 'ミリ秒', '밀리초', 'Milliseconde', 'Миллисекунда', 'Milisegundo'],
    ['s', 's', 1, 'Second', '秒', '秒', '초', 'Seconde', 'Секунда', 'Segundo'],
    ['min', 'min', 60, 'Minute', '分钟', '分', '분', 'Minute', 'Минута', 'Minuto'],
    ['h', 'h', 3600, 'Hour', '小时', '時間', '시간', 'Heure', 'Час', 'Hora'],
    ['d', 'd', 86400, 'Day (24 hours)', '天（24 小时）', '日（24時間）', '일(24시간)', 'Jour de 24 heures', 'Сутки (24 часа)', 'Día de 24 horas'],
    ['wk', 'wk', 604800, 'Week', '周', '週', '주', 'Semaine', 'Неделя', 'Semana'],
  ]),
  category('pressure', ['bar', 'psi'], [
    ['pa', 'Pa', 1, 'Pascal', '帕斯卡', 'パスカル', '파스칼', 'Pascal', 'Паскаль', 'Pascal'],
    ['hpa', 'hPa', 100, 'Hectopascal', '百帕', 'ヘクトパスカル', '헥토파스칼', 'Hectopascal', 'Гектопаскаль', 'Hectopascal'],
    ['kpa', 'kPa', 1000, 'Kilopascal', '千帕', 'キロパスカル', '킬로파스칼', 'Kilopascal', 'Килопаскаль', 'Kilopascal'],
    ['mpa', 'MPa', 1e6, 'Megapascal', '兆帕', 'メガパスカル', '메가파스칼', 'Mégapascal', 'Мегапаскаль', 'Megapascal'],
    ['bar', 'bar', 100000, 'Bar', '巴', 'バール', '바', 'Bar', 'Бар', 'Bar'],
    ['atm', 'atm', 101325, 'Standard atmosphere', '标准大气压', '標準気圧', '표준기압', 'Atmosphère normale', 'Стандартная атмосфера', 'Atmósfera estándar'],
    ['psi', 'psi', poundForce / inch ** 2, 'Pound-force per square inch', '磅力每平方英寸', '重量ポンド毎平方インチ', '제곱인치당 파운드힘', 'Livre-force par pouce carré', 'Фунт-сила на квадратный дюйм', 'Libra-fuerza por pulgada cuadrada'],
    ['mmhg', 'mmHg', 13.5951 * standardGravity, 'Millimeter of mercury', '毫米汞柱', '水銀柱ミリメートル', '수은주밀리미터', 'Millimètre de mercure', 'Миллиметр ртутного столба', 'Milímetro de mercurio'],
  ]),
  category('force', ['n', 'lbf'], [
    ['n', 'N', 1, 'Newton', '牛顿', 'ニュートン', '뉴턴', 'Newton', 'Ньютон', 'Newton'],
    ['kn', 'kN', 1000, 'Kilonewton', '千牛顿', 'キロニュートン', '킬로뉴턴', 'Kilonewton', 'Килоньютон', 'Kilonewton'],
    ['mn', 'mN', 0.001, 'Millinewton', '毫牛顿', 'ミリニュートン', '밀리뉴턴', 'Millinewton', 'Миллиньютон', 'Milinewton'],
    ['kgf', 'kgf', standardGravity, 'Kilogram-force', '千克力（公斤力）', '重量キログラム', '킬로그램힘', 'Kilogramme-force', 'Килограмм-сила', 'Kilogramo-fuerza'],
    ['gf', 'gf', standardGravity / 1000, 'Gram-force', '克力', '重量グラム', '그램힘', 'Gramme-force', 'Грамм-сила', 'Gramo-fuerza'],
    ['lbf', 'lbf', poundForce, 'Pound-force', '磅力', '重量ポンド', '파운드힘', 'Livre-force', 'Фунт-сила', 'Libra-fuerza'],
    ['ozf', 'ozf', poundForce / 16, 'Ounce-force', '盎司力', '重量オンス', '온스힘', 'Once-force', 'Унция-сила', 'Onza-fuerza'],
  ]),
]

export function unitLabel(unit: UnitDefinition, locale: string): string {
  const language = locale.toLowerCase().split(/[-_]/)[0]
  const index = languages.indexOf(language)
  return unit.names[index < 0 ? 0 : index]
}

export function convertUnits(value: number, from: UnitDefinition, to: UnitDefinition): number {
  if (!Number.isFinite(value) || from.category !== to.category) return NaN
  if (from.id === to.id) return value
  if (from.category !== 'temperature') return value * (from.factor / to.factor)

  // Direct temperature formulas preserve exact reference points such as −459.67 °F = 0 K.
  if (from.id === 'f') return to.id === 'k' ? (value + 459.67) / 1.8 : (value - 32) / 1.8
  if (from.id === 'k') return to.id === 'f' ? (value - 273.15) * 1.8 + 32 : value - 273.15
  return to.id === 'f' ? value * 1.8 + 32 : value + 273.15
}

export function formatUnitValue(value: number): string {
  if (!Number.isFinite(value)) return ''
  const rounded = Number(value.toPrecision(15))
  return Number.isFinite(rounded) ? String(rounded) : String(value)
}
