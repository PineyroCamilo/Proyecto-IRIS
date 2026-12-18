import type { Locale } from '../../../i18n/locales';

const en = {
  open: 'Open a CSV file', save: 'Download CSV', clear: 'Empty the table', example: 'Use an example', undo: 'Undo', column: 'Column {n}', nameOf: 'Name of column {n}', cell: '{column}, row {n}', addColumn: 'Add a column', drop: 'Remove {column}', table: 'Data table', row: 'Row',
  hint: 'Type, paste from a spreadsheet or open a file. Nothing leaves this browser, and nothing is kept when the page is closed.', loaded: '{rows} rows and {columns} columns.', cut: 'The file was larger than the limit of {rows} rows and {columns} columns, so part of it was left out.', badFile: 'This file couldn’t be read as a table.', bigFile: 'This file is larger than {n} MB.',
  one: 'One variable', two: 'Relationship', all: 'Compare', of: 'Column', chart: 'Chart', histogram: 'Histogram', box: 'Box plot', bars: 'Bars', groups: 'Classes', auto: 'Automatic', quartiles: 'Quartiles', inclusive: 'As spreadsheets do', halves: 'Median of each half',
  empty: 'Add some data to see its summary.', noNumbers: 'This column has no figures to summarise, so its values are counted.', needTwo: 'This needs two columns with figures.', odd: 'Entries that aren’t figures, left out: {n}.', blank: 'Empty cells: {n}.',
  n: 'Number of values', mean: 'Mean', median: 'Median', mode: 'Mode', noMode: 'None', sum: 'Sum', sd: 'Sample standard deviation', sdp: 'Population standard deviation', variance: 'Sample variance', min: 'Minimum', max: 'Maximum', range: 'Range', q1: 'First quartile', q3: 'Third quartile', iqr: 'Interquartile range', skew: 'Skewness', outliers: 'Outliers', none: 'None', distinct: 'Different values',
  frequencies: 'Frequencies', value: 'Value', count: 'Count', share: 'Share', cumulative: 'Cumulative', more: 'and {n} more',
  x: 'Horizontal', y: 'Vertical', model: 'Trend', noModel: 'None', linear: 'Line', quadratic: 'Parabola', cubic: 'Cubic', exponential: 'Exponential', logarithmic: 'Logarithmic', power: 'Power',
  r: 'Correlation (r)', r2: 'Fit (R²)', error: 'Standard error', equation: 'Equation', pairs: 'Pairs of values', predict: 'Estimate for x', estimate: 'Estimated y', outside: 'It is outside the range of the data, so it is less reliable.', logs: 'Fitted on logarithms, as spreadsheets do.', cause: 'A strong correlation doesn’t prove that one thing causes the other.', noR: 'One of the columns never changes, so there is no correlation.',
  few: 'There aren’t enough pairs for this trend.', same: 'The horizontal values are too alike for this trend.', positiveX: 'This trend needs every horizontal value to be greater than zero.', positiveY: 'This trend needs every vertical value to be greater than zero.',
  graph: 'Open in Graph Studio', image: 'Download the chart', about: 'A box holds the middle half of the values. Its whiskers reach the last value within one and a half boxes, and anything further is marked as an outlier.', noscript: 'This page needs JavaScript.',
  samples: { plants: 'Plants and light', height: 'Light (hours)', growth: 'Growth (cm)', kind: 'Pot', clay: 'Clay', glass: 'Glass' }, sampleNote: 'Invented figures, to try the tools.', charted: '{chart}: {column}',
} as const;
type Same<T> = { readonly [K in keyof T]: T[K] extends string ? string : Same<T[K]> };
export type DataText = Same<typeof en>;

const es: DataText = {
  open: 'Abrir un archivo CSV', save: 'Descargar CSV', clear: 'Vaciar la tabla', example: 'Usar un ejemplo', undo: 'Deshacer', column: 'Columna {n}', nameOf: 'Nombre de la columna {n}', cell: '{column}, fila {n}', addColumn: 'Agregar una columna', drop: 'Quitar {column}', table: 'Tabla de datos', row: 'Fila',
  hint: 'Escribir, pegar desde una planilla o abrir un archivo. Nada sale de este navegador ni se guarda al cerrar la página.', loaded: '{rows} filas y {columns} columnas.', cut: 'El archivo superaba el límite de {rows} filas y {columns} columnas, así que una parte quedó afuera.', badFile: 'No se pudo leer este archivo como una tabla.', bigFile: 'Este archivo pesa más de {n} MB.',
  one: 'Una variable', two: 'Relación', all: 'Comparar', of: 'Columna', chart: 'Gráfico', histogram: 'Histograma', box: 'Caja', bars: 'Barras', groups: 'Intervalos', auto: 'Automático', quartiles: 'Cuartiles', inclusive: 'Como en las planillas', halves: 'Mediana de cada mitad',
  empty: 'Agregar datos para ver su resumen.', noNumbers: 'Esta columna no tiene números para resumir, así que se cuentan sus valores.', needTwo: 'Hacen falta dos columnas con números.', odd: 'Datos que no son números y quedaron afuera: {n}.', blank: 'Celdas vacías: {n}.',
  n: 'Cantidad de datos', mean: 'Media', median: 'Mediana', mode: 'Moda', noMode: 'No tiene', sum: 'Suma', sd: 'Desviación estándar de la muestra', sdp: 'Desviación estándar de la población', variance: 'Varianza de la muestra', min: 'Mínimo', max: 'Máximo', range: 'Rango', q1: 'Primer cuartil', q3: 'Tercer cuartil', iqr: 'Rango intercuartílico', skew: 'Asimetría', outliers: 'Valores atípicos', none: 'Ninguno', distinct: 'Valores distintos',
  frequencies: 'Frecuencias', value: 'Valor', count: 'Cantidad', share: 'Porcentaje', cumulative: 'Acumulado', more: 'y {n} más',
  x: 'Horizontal', y: 'Vertical', model: 'Tendencia', noModel: 'Ninguna', linear: 'Recta', quadratic: 'Parábola', cubic: 'Cúbica', exponential: 'Exponencial', logarithmic: 'Logarítmica', power: 'Potencial',
  r: 'Correlación (r)', r2: 'Ajuste (R²)', error: 'Error estándar', equation: 'Ecuación', pairs: 'Pares de datos', predict: 'Estimar para x', estimate: 'y estimada', outside: 'Está fuera del rango de los datos, así que es menos confiable.', logs: 'Ajustada con logaritmos, como hacen las planillas.', cause: 'Una correlación fuerte no prueba que una cosa cause la otra.', noR: 'Una de las columnas no varía, así que no hay correlación.',
  few: 'No hay suficientes pares para esta tendencia.', same: 'Los valores horizontales son demasiado parecidos para esta tendencia.', positiveX: 'Para esta tendencia, todos los valores horizontales deben ser mayores que cero.', positiveY: 'Para esta tendencia, todos los valores verticales deben ser mayores que cero.',
  graph: 'Abrir en Graph Studio', image: 'Descargar el gráfico', about: 'La caja contiene la mitad central de los datos. Sus brazos llegan hasta el último dato a menos de una caja y media, y lo que queda más lejos se marca como atípico.', noscript: 'Esta página necesita JavaScript.',
  samples: { plants: 'Plantas y luz', height: 'Luz (horas)', growth: 'Crecimiento (cm)', kind: 'Maceta', clay: 'Barro', glass: 'Vidrio' }, sampleNote: 'Datos inventados para probar las herramientas.', charted: '{chart}: {column}',
};

const zhHans: DataText = {
  open: '打开 CSV 文件', save: '下载 CSV', clear: '清空表格', example: '使用示例', undo: '撤销', column: '第 {n} 列', nameOf: '第 {n} 列的名称', cell: '{column}，第 {n} 行', addColumn: '添加一列', drop: '移除 {column}', table: '数据表', row: '行',
  hint: '可直接输入、从电子表格粘贴或打开文件。数据不会离开此浏览器，关闭页面后也不会保留。', loaded: '{rows} 行，{columns} 列。', cut: '文件超过 {rows} 行、{columns} 列的上限，因此有一部分未载入。', badFile: '无法将此文件读取为表格。', bigFile: '此文件大于 {n} MB。',
  one: '单变量', two: '关系', all: '比较', of: '列', chart: '图表', histogram: '直方图', box: '箱线图', bars: '条形图', groups: '分组', auto: '自动', quartiles: '四分位数', inclusive: '与电子表格相同', halves: '两半各取中位数',
  empty: '添加数据即可查看摘要。', noNumbers: '此列没有可汇总的数字，因此统计各值出现的次数。', needTwo: '需要两列数字。', odd: '未计入的非数字内容：{n}。', blank: '空单元格：{n}。',
  n: '数据个数', mean: '平均数', median: '中位数', mode: '众数', noMode: '无', sum: '总和', sd: '样本标准差', sdp: '总体标准差', variance: '样本方差', min: '最小值', max: '最大值', range: '极差', q1: '第一四分位数', q3: '第三四分位数', iqr: '四分位距', skew: '偏度', outliers: '离群值', none: '无', distinct: '不同的值',
  frequencies: '频数', value: '值', count: '个数', share: '占比', cumulative: '累计', more: '另有 {n} 个',
  x: '横轴', y: '纵轴', model: '趋势', noModel: '无', linear: '直线', quadratic: '抛物线', cubic: '三次曲线', exponential: '指数', logarithmic: '对数', power: '幂函数',
  r: '相关系数 (r)', r2: '拟合度 (R²)', error: '标准误差', equation: '方程', pairs: '数据对数', predict: '按 x 估计', estimate: '估计的 y', outside: '它超出数据范围，因此不太可靠。', logs: '与电子表格一样，对对数进行拟合。', cause: '相关性强并不能证明一件事导致另一件事。', noR: '其中一列没有变化，因此没有相关性。',
  few: '数据对数不足，无法计算此趋势。', same: '横轴的值过于接近，无法计算此趋势。', positiveX: '此趋势要求所有横轴的值都大于零。', positiveY: '此趋势要求所有纵轴的值都大于零。',
  graph: '在 Graph Studio 中打开', image: '下载图表', about: '箱体包含中间一半的数据。须线延伸到一倍半箱长以内的最后一个数据，更远的标为离群值。', noscript: '此页面需要 JavaScript。',
  samples: { plants: '植物与光照', height: '光照（小时）', growth: '生长（厘米）', kind: '花盆', clay: '陶土', glass: '玻璃' }, sampleNote: '示例数据为虚构，仅供试用。', charted: '{chart}：{column}',
};

const hi: DataText = {
  open: 'CSV फ़ाइल खोलें', save: 'CSV डाउनलोड करें', clear: 'तालिका खाली करें', example: 'उदाहरण इस्तेमाल करें', undo: 'पूर्ववत करें', column: 'स्तंभ {n}', nameOf: 'स्तंभ {n} का नाम', cell: '{column}, पंक्ति {n}', addColumn: 'स्तंभ जोड़ें', drop: '{column} हटाएँ', table: 'डेटा तालिका', row: 'पंक्ति',
  hint: 'लिखें, स्प्रेडशीट से चिपकाएँ या फ़ाइल खोलें। कुछ भी इस ब्राउज़र से बाहर नहीं जाता और पेज बंद होने पर कुछ नहीं बचता।', loaded: '{rows} पंक्तियाँ और {columns} स्तंभ।', cut: 'फ़ाइल {rows} पंक्तियों और {columns} स्तंभों की सीमा से बड़ी थी, इसलिए उसका कुछ हिस्सा छूट गया।', badFile: 'इस फ़ाइल को तालिका की तरह नहीं पढ़ा जा सका।', bigFile: 'यह फ़ाइल {n} MB से बड़ी है।',
  one: 'एक चर', two: 'संबंध', all: 'तुलना', of: 'स्तंभ', chart: 'चार्ट', histogram: 'हिस्टोग्राम', box: 'बॉक्स आरेख', bars: 'दंड', groups: 'वर्ग', auto: 'अपने आप', quartiles: 'चतुर्थक', inclusive: 'स्प्रेडशीट की तरह', halves: 'हर आधे की माध्यिका',
  empty: 'सारांश देखने के लिए डेटा जोड़ें।', noNumbers: 'इस स्तंभ में सारांश के लिए संख्याएँ नहीं हैं, इसलिए मान गिने जाते हैं।', needTwo: 'इसके लिए संख्याओं वाले दो स्तंभ चाहिए।', odd: 'जो संख्या नहीं हैं और छोड़ दिए गए: {n}।', blank: 'खाली खाने: {n}।',
  n: 'मानों की संख्या', mean: 'माध्य', median: 'माध्यिका', mode: 'बहुलक', noMode: 'कोई नहीं', sum: 'योग', sd: 'प्रतिदर्श मानक विचलन', sdp: 'समष्टि मानक विचलन', variance: 'प्रतिदर्श प्रसरण', min: 'न्यूनतम', max: 'अधिकतम', range: 'परिसर', q1: 'पहला चतुर्थक', q3: 'तीसरा चतुर्थक', iqr: 'अंतर-चतुर्थक परिसर', skew: 'वैषम्य', outliers: 'बाहरी मान', none: 'कोई नहीं', distinct: 'अलग-अलग मान',
  frequencies: 'बारंबारता', value: 'मान', count: 'गिनती', share: 'प्रतिशत', cumulative: 'संचयी', more: 'और {n} अन्य',
  x: 'क्षैतिज', y: 'ऊर्ध्वाधर', model: 'रुझान', noModel: 'कोई नहीं', linear: 'सरल रेखा', quadratic: 'परवलय', cubic: 'त्रिघात', exponential: 'चरघातांकी', logarithmic: 'लघुगणकीय', power: 'घात',
  r: 'सहसंबंध (r)', r2: 'अनुरूपता (R²)', error: 'मानक त्रुटि', equation: 'समीकरण', pairs: 'मानों के युग्म', predict: 'x के लिए अनुमान', estimate: 'अनुमानित y', outside: 'यह डेटा की सीमा से बाहर है, इसलिए कम भरोसेमंद है।', logs: 'स्प्रेडशीट की तरह लघुगणकों पर बैठाया गया।', cause: 'मज़बूत सहसंबंध यह साबित नहीं करता कि एक चीज़ दूसरी का कारण है।', noR: 'एक स्तंभ में कोई बदलाव नहीं है, इसलिए सहसंबंध नहीं है।',
  few: 'इस रुझान के लिए पर्याप्त युग्म नहीं हैं।', same: 'इस रुझान के लिए क्षैतिज मान बहुत मिलते-जुलते हैं।', positiveX: 'इस रुझान के लिए हर क्षैतिज मान शून्य से बड़ा होना चाहिए।', positiveY: 'इस रुझान के लिए हर ऊर्ध्वाधर मान शून्य से बड़ा होना चाहिए।',
  graph: 'Graph Studio में खोलें', image: 'चार्ट डाउनलोड करें', about: 'बॉक्स में बीच के आधे मान होते हैं। उसकी भुजाएँ डेढ़ बॉक्स के भीतर के आख़िरी मान तक जाती हैं, और उससे दूर के मान बाहरी माने जाते हैं।', noscript: 'इस पेज के लिए JavaScript ज़रूरी है।',
  samples: { plants: 'पौधे और रोशनी', height: 'रोशनी (घंटे)', growth: 'वृद्धि (सेमी)', kind: 'गमला', clay: 'मिट्टी', glass: 'काँच' }, sampleNote: 'आज़माने के लिए मनगढ़ंत आँकड़े।', charted: '{chart}: {column}',
};

const ar: DataText = {
  open: 'فتح ملف CSV', save: 'تنزيل CSV', clear: 'إفراغ الجدول', example: 'استخدام مثال', undo: 'تراجع', column: 'العمود {n}', nameOf: 'اسم العمود {n}', cell: '{column}، الصف {n}', addColumn: 'إضافة عمود', drop: 'إزالة {column}', table: 'جدول البيانات', row: 'الصف',
  hint: 'اكتب أو الصق من جدول بيانات أو افتح ملفًا. لا يغادر شيء هذا المتصفح ولا يُحفظ شيء عند إغلاق الصفحة.', loaded: '{rows} صف و{columns} عمود.', cut: 'تجاوز الملف الحد البالغ {rows} صف و{columns} عمود، لذلك تُرك جزء منه.', badFile: 'تعذرت قراءة هذا الملف كجدول.', bigFile: 'حجم هذا الملف أكبر من {n} ميغابايت.',
  one: 'متغير واحد', two: 'العلاقة', all: 'مقارنة', of: 'العمود', chart: 'الرسم', histogram: 'مدرج تكراري', box: 'مخطط الصندوق', bars: 'أعمدة', groups: 'الفئات', auto: 'تلقائي', quartiles: 'الربيعات', inclusive: 'كما في جداول البيانات', halves: 'وسيط كل نصف',
  empty: 'أضف بيانات لعرض ملخصها.', noNumbers: 'لا يحتوي هذا العمود على أعداد لتلخيصها، لذلك تُعد قيمه.', needTwo: 'يحتاج هذا إلى عمودين من الأعداد.', odd: 'إدخالات ليست أعدادًا ولم تُحتسب: {n}.', blank: 'خلايا فارغة: {n}.',
  n: 'عدد القيم', mean: 'المتوسط', median: 'الوسيط', mode: 'المنوال', noMode: 'لا يوجد', sum: 'المجموع', sd: 'الانحراف المعياري للعينة', sdp: 'الانحراف المعياري للمجتمع', variance: 'تباين العينة', min: 'الأصغر', max: 'الأكبر', range: 'المدى', q1: 'الربيع الأول', q3: 'الربيع الثالث', iqr: 'المدى الربيعي', skew: 'الالتواء', outliers: 'القيم المتطرفة', none: 'لا يوجد', distinct: 'القيم المختلفة',
  frequencies: 'التكرارات', value: 'القيمة', count: 'العدد', share: 'النسبة', cumulative: 'التراكمي', more: 'و{n} أخرى',
  x: 'الأفقي', y: 'الرأسي', model: 'الاتجاه', noModel: 'بدون', linear: 'مستقيم', quadratic: 'قطع مكافئ', cubic: 'تكعيبي', exponential: 'أسي', logarithmic: 'لوغاريتمي', power: 'قوة',
  r: 'الارتباط (r)', r2: 'جودة المطابقة (R²)', error: 'الخطأ المعياري', equation: 'المعادلة', pairs: 'أزواج القيم', predict: 'تقدير عند x', estimate: 'قيمة y المقدرة', outside: 'تقع خارج مدى البيانات، لذلك هي أقل موثوقية.', logs: 'طُوبق باستخدام اللوغاريتمات كما تفعل جداول البيانات.', cause: 'الارتباط القوي لا يثبت أن أحد الأمرين يسبب الآخر.', noR: 'أحد العمودين لا يتغير، لذلك لا يوجد ارتباط.',
  few: 'لا توجد أزواج كافية لهذا الاتجاه.', same: 'القيم الأفقية متقاربة جدًا لهذا الاتجاه.', positiveX: 'يتطلب هذا الاتجاه أن تكون كل القيم الأفقية أكبر من الصفر.', positiveY: 'يتطلب هذا الاتجاه أن تكون كل القيم الرأسية أكبر من الصفر.',
  graph: 'فتح في Graph Studio', image: 'تنزيل الرسم', about: 'يضم الصندوق النصف الأوسط من القيم. ويمتد طرفاه إلى آخر قيمة ضمن مسافة صندوق ونصف، وما بعد ذلك يُعد متطرفًا.', noscript: 'تحتاج هذه الصفحة إلى JavaScript.',
  samples: { plants: 'النباتات والضوء', height: 'الضوء (ساعات)', growth: 'النمو (سم)', kind: 'الأصيص', clay: 'فخار', glass: 'زجاج' }, sampleNote: 'أرقام مختلقة لتجربة الأدوات.', charted: '{chart}: {column}',
};
export const dataText: Record<Locale, DataText> = { en, 'zh-hans': zhHans, hi, es, ar };
