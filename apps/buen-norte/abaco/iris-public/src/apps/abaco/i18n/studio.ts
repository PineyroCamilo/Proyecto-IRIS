import type { Locale } from '../../../i18n/locales';

const en = {
  nav: 'Workspaces', dark: 'Dark mode', light: 'Light mode',
  workspaces: {
    graph: { name: 'Graph Studio', lead: 'Draw functions, move their parameters and see where they cross, peak and break.', words: 'plot function graph curve parabola sine roots intersection table slider' },
    geometry: { name: 'Geometry Studio', lead: 'Points, lines and circles that keep their relations when they move.', words: 'geometry construction triangle compass ruler perpendicular parallel angle' },
    data: { name: 'Data', lead: 'A table of your own with its summary, charts and trends.', words: 'statistics data csv table histogram box plot scatter regression correlation mean quartiles spreadsheet' },
    algebra: { name: 'Algebra', lead: 'Equations, systems, matrices and expressions, solved exactly and checked.', words: 'algebra' },
    calculus: { name: 'Calculus', lead: 'Derivatives, integrals, limits and series, with steps and graphs.', words: 'calculus' },
    calculators: { name: 'Calculators', lead: 'Numbers, geometry, money and time, with the formula and the working.', words: 'calculator' },
    converters: { name: 'Converters', lead: 'Length, mass, temperature and five more, in every unit at once.', words: 'convert units' },
  },
  graph: {
    open: 'Open Graph Studio', lines: 'Expressions', line: 'Expression {n}', add: 'Add an expression', remove: 'Remove expression {n}', hide: 'Hide expression {n}', show: 'Show expression {n}', placeholder: 'Write a function',
    slider: 'Create slider:', value: 'Value of {name}', min: 'From', max: 'To', step: 'Step', play: 'Animate {name}', stop: 'Stop {name}', symbols: 'Symbols', piece: 'piecewise',
    points: 'Key points', table: 'Table', view: 'View', save: 'Image',
    root: 'Root', maximum: 'Maximum', minimum: 'Minimum', meets: 'Meets {name}', start: 'Crosses the y axis', asymptote: 'Vertical asymptote', hole: 'Hole', jump: 'Jump', same: 'Same curve as {name}', flat: 'It is zero along a whole stretch.', dense: 'There are too many breaks to list at this scale.',
    none: 'No key points in this window.', pick: 'Choose a function to see its key points.', note: 'Found numerically in the visible window. There may be others outside it.',
    tableFrom: 'Start', tableStep: 'Step', tableMore: 'More rows', undefined: 'undefined',
    zoomIn: 'Zoom in', zoomOut: 'Zoom out', home: 'Back to the start', square: 'Same scale on both axes', angles: 'Angles', degrees: 'Degrees', radians: 'Radians', pi: 'Horizontal axis in multiples of π', xRange: 'Horizontal window', yRange: 'Vertical window', to: 'to',
    saveLight: 'Save on a light background', saveDark: 'Save on a dark background', saveNote: 'A PNG image of the visible window, with its expressions.',
    example: 'Start with an example', examples: { parabola: 'Parabola and line', wave: 'Wave with sliders', pieces: 'Piecewise function', breaks: 'Asymptotes and holes', growth: 'Exponential and logarithm' },
    canvas: 'Graph of {list}. Horizontal window from {a} to {b}, vertical from {c} to {d}.', empty: 'Empty graph', keys: 'Arrow keys move the graph, plus and minus change the scale and zero goes back to the start.',
    help: 'How to write', helpItems: ['Products can be written together: 2x, x(x+1).', 'Other letters become sliders: a x + b.', 'Piecewise: {x<0: −x; x≥0: x²}. A condition after a function limits it: x² {x>0}.', 'A point is (1; 2) and a vertical line is x = 3.', 'A name lets other lines use it: f(x) = x², then f(x+1).'],
    keep: 'The address of this page keeps the graph. Copying it is enough to come back or share it.', unknown: '“{name}” has no value yet.', twice: '“{name}” is already defined.', circular: 'This expression depends on itself.', noscript: 'Graph Studio needs JavaScript.',
    about: 'Curves are drawn piece by piece: they stop at the edge of their domain and never join the two sides of an asymptote or a jump.',
  },
} as const;
type Same<T> = { readonly [K in keyof T]: T[K] extends string ? string : T[K] extends readonly string[] ? readonly string[] : Same<T[K]> };
export type StudioText = Same<typeof en>;

const es: StudioText = {
  nav: 'Espacios de trabajo', dark: 'Modo oscuro', light: 'Modo claro',
  workspaces: {
    graph: { name: 'Graph Studio', lead: 'Dibujar funciones, mover sus parámetros y ver dónde se cruzan, llegan al máximo o se interrumpen.', words: 'graficar función gráfica curva parábola seno raíces intersección tabla deslizador' },
    geometry: { name: 'Geometry Studio', lead: 'Puntos, rectas y circunferencias que conservan sus relaciones al moverse.', words: 'geometría construcción triángulo compás regla perpendicular paralela ángulo' },
    data: { name: 'Datos', lead: 'Una tabla propia con su resumen, sus gráficos y sus tendencias.', words: 'estadística datos csv tabla histograma caja dispersión regresión correlación media cuartiles planilla' },
    algebra: { name: 'Álgebra', lead: 'Ecuaciones, sistemas, matrices y expresiones, resueltas de forma exacta y comprobadas.', words: 'álgebra' },
    calculus: { name: 'Cálculo', lead: 'Derivadas, integrales, límites y series, con pasos y gráficos.', words: 'cálculo' },
    calculators: { name: 'Calculadoras', lead: 'Números, geometría, dinero y tiempo, con la fórmula y el procedimiento.', words: 'calculadora' },
    converters: { name: 'Conversores', lead: 'Longitud, masa, temperatura y cinco más, en todas las unidades a la vez.', words: 'convertir unidades' },
  },
  graph: {
    open: 'Abrir Graph Studio', lines: 'Expresiones', line: 'Expresión {n}', add: 'Agregar una expresión', remove: 'Quitar la expresión {n}', hide: 'Ocultar la expresión {n}', show: 'Mostrar la expresión {n}', placeholder: 'Escribir una función',
    slider: 'Crear deslizador:', value: 'Valor de {name}', min: 'Desde', max: 'Hasta', step: 'Paso', play: 'Animar {name}', stop: 'Detener {name}', symbols: 'Símbolos', piece: 'por partes',
    points: 'Puntos clave', table: 'Tabla', view: 'Vista', save: 'Imagen',
    root: 'Raíz', maximum: 'Máximo', minimum: 'Mínimo', meets: 'Se cruza con {name}', start: 'Corta el eje y', asymptote: 'Asíntota vertical', hole: 'Hueco', jump: 'Salto', same: 'Misma curva que {name}', flat: 'Vale cero en todo un tramo.', dense: 'A esta escala hay demasiadas interrupciones para listarlas.',
    none: 'No hay puntos clave en esta ventana.', pick: 'Elegir una función para ver sus puntos clave.', note: 'Hallados de forma numérica en la ventana visible. Puede haber otros fuera de ella.',
    tableFrom: 'Inicio', tableStep: 'Paso', tableMore: 'Más filas', undefined: 'no definida',
    zoomIn: 'Acercar', zoomOut: 'Alejar', home: 'Volver al inicio', square: 'Misma escala en los dos ejes', angles: 'Ángulos', degrees: 'Grados', radians: 'Radianes', pi: 'Eje horizontal en múltiplos de π', xRange: 'Ventana horizontal', yRange: 'Ventana vertical', to: 'a',
    saveLight: 'Guardar con fondo claro', saveDark: 'Guardar con fondo oscuro', saveNote: 'Una imagen PNG de la ventana visible, con sus expresiones.',
    example: 'Empezar con un ejemplo', examples: { parabola: 'Parábola y recta', wave: 'Onda con deslizadores', pieces: 'Función por partes', breaks: 'Asíntotas y huecos', growth: 'Exponencial y logaritmo' },
    canvas: 'Gráfico de {list}. Ventana horizontal de {a} a {b} y vertical de {c} a {d}.', empty: 'Gráfico vacío', keys: 'Las flechas mueven el gráfico, más y menos cambian la escala y cero vuelve al inicio.',
    help: 'Cómo escribir', helpItems: ['Los productos se pueden escribir juntos: 2x, x(x+1).', 'Las demás letras se vuelven deslizadores: a x + b.', 'Por partes: {x<0: −x; x≥0: x²}. Una condición después de la función la limita: x² {x>0}.', 'Un punto es (1; 2) y una recta vertical, x = 3.', 'Con un nombre, otras líneas la pueden usar: f(x) = x² y después f(x+1).'],
    keep: 'La dirección de esta página guarda el gráfico. Alcanza con copiarla para volver o compartirlo.', unknown: '«{name}» todavía no tiene valor.', twice: '«{name}» ya está definida.', circular: 'Esta expresión depende de sí misma.', noscript: 'Graph Studio necesita JavaScript.',
    about: 'Las curvas se dibujan por tramos: terminan donde termina su dominio y nunca unen los dos lados de una asíntota o de un salto.',
  },
};

const zhHans: StudioText = {
  nav: '工作区', dark: '深色模式', light: '浅色模式',
  workspaces: {
    graph: { name: 'Graph Studio', lead: '绘制函数，调整参数，查看交点、极值和间断之处。', words: '函数 图像 绘图 曲线 抛物线 正弦 零点 交点 表格 滑块' },
    geometry: { name: 'Geometry Studio', lead: '移动时仍保持相互关系的点、线与圆。', words: '几何 作图 三角形 圆规 直尺 垂线 平行线 角' },
    data: { name: '数据', lead: '自己的数据表，附摘要、图表与趋势。', words: '统计 数据 表格 直方图 箱线图 散点图 回归 相关 平均数 四分位数' },
    algebra: { name: '代数', lead: '方程、方程组、矩阵与表达式，精确求解并经过检验。', words: '代数' },
    calculus: { name: '微积分', lead: '导数、积分、极限与级数，附步骤和图像。', words: '微积分' },
    calculators: { name: '计算器', lead: '数字、几何、金钱与时间，附公式和计算过程。', words: '计算' },
    converters: { name: '单位换算', lead: '长度、质量、温度等八类，一次换算成所有单位。', words: '换算 单位' },
  },
  graph: {
    open: '打开 Graph Studio', lines: '表达式', line: '表达式 {n}', add: '添加表达式', remove: '移除表达式 {n}', hide: '隐藏表达式 {n}', show: '显示表达式 {n}', placeholder: '输入函数',
    slider: '创建滑块：', value: '{name} 的值', min: '从', max: '到', step: '步长', play: '播放 {name}', stop: '停止 {name}', symbols: '符号', piece: '分段',
    points: '关键点', table: '数值表', view: '视图', save: '图片',
    root: '零点', maximum: '极大值', minimum: '极小值', meets: '与 {name} 相交', start: '与 y 轴相交', asymptote: '垂直渐近线', hole: '空心点', jump: '跳跃', same: '与 {name} 是同一条曲线', flat: '在一整段区间上为零。', dense: '在此比例下间断过多，无法逐一列出。',
    none: '此窗口内没有关键点。', pick: '选择一个函数以查看关键点。', note: '在可见窗口内以数值方法求得，窗口之外可能还有其他点。',
    tableFrom: '起始值', tableStep: '步长', tableMore: '更多行', undefined: '无定义',
    zoomIn: '放大', zoomOut: '缩小', home: '回到初始视图', square: '两轴使用相同比例', angles: '角度', degrees: '角度制', radians: '弧度制', pi: '横轴以 π 的倍数标注', xRange: '横轴范围', yRange: '纵轴范围', to: '至',
    saveLight: '以浅色背景保存', saveDark: '以深色背景保存', saveNote: '将可见窗口连同表达式保存为 PNG 图片。',
    example: '从示例开始', examples: { parabola: '抛物线与直线', wave: '带滑块的波形', pieces: '分段函数', breaks: '渐近线与空心点', growth: '指数与对数' },
    canvas: '{list} 的图像。横轴从 {a} 到 {b}，纵轴从 {c} 到 {d}。', empty: '空白图像', keys: '方向键移动图像，加号和减号调整比例，数字零回到初始视图。',
    help: '书写方式', helpItems: ['乘号可以省略：2x、x(x+1)。', '其他字母会成为滑块：a x + b。', '分段函数：{x<0: −x; x≥0: x²}。在函数后加条件可限定范围：x² {x>0}。', '点写作 (1; 2)，竖直线写作 x = 3。', '命名后可在其他行中使用：f(x) = x²，然后 f(x+1)。'],
    keep: '此页面的网址保存着图像，复制网址即可返回或分享。', unknown: '“{name}”还没有值。', twice: '“{name}”已经定义过。', circular: '此表达式依赖于自身。', noscript: 'Graph Studio 需要启用 JavaScript。',
    about: '曲线逐段绘制：在定义域边界处停止，绝不连接渐近线或跳跃两侧的点。',
  },
};

const hi: StudioText = {
  nav: 'कार्यस्थान', dark: 'डार्क मोड', light: 'लाइट मोड',
  workspaces: {
    graph: { name: 'Graph Studio', lead: 'फलन का ग्राफ़ बनाएँ, उसके प्राचल बदलें और देखें कि वह कहाँ काटता, चरम पर पहुँचता या टूटता है।', words: 'ग्राफ़ फलन वक्र परवलय साइन मूल प्रतिच्छेद तालिका स्लाइडर' },
    geometry: { name: 'Geometry Studio', lead: 'ऐसे बिंदु, रेखाएँ और वृत्त जो हिलने पर भी अपने संबंध बनाए रखते हैं।', words: 'ज्यामिति रचना त्रिभुज परकार पैमाना लंब समांतर कोण' },
    data: { name: 'डेटा', lead: 'आपकी अपनी तालिका, उसका सारांश, चार्ट और रुझान।', words: 'सांख्यिकी डेटा तालिका हिस्टोग्राम बॉक्स प्रकीर्ण समाश्रयण सहसंबंध माध्य चतुर्थक' },
    algebra: { name: 'बीजगणित', lead: 'समीकरण, निकाय, आव्यूह और व्यंजक, सटीक हल और जाँच के साथ।', words: 'बीजगणित' },
    calculus: { name: 'कलन', lead: 'अवकलज, समाकल, सीमाएँ और श्रेणियाँ, चरणों और ग्राफ़ के साथ।', words: 'कलन' },
    calculators: { name: 'कैलकुलेटर', lead: 'संख्याएँ, ज्यामिति, पैसा और समय, सूत्र और गणना के साथ।', words: 'गणना' },
    converters: { name: 'कन्वर्टर', lead: 'लंबाई, द्रव्यमान, तापमान और पाँच अन्य, एक साथ सभी इकाइयों में।', words: 'इकाई बदलें' },
  },
  graph: {
    open: 'Graph Studio खोलें', lines: 'व्यंजक', line: 'व्यंजक {n}', add: 'व्यंजक जोड़ें', remove: 'व्यंजक {n} हटाएँ', hide: 'व्यंजक {n} छिपाएँ', show: 'व्यंजक {n} दिखाएँ', placeholder: 'फलन लिखें',
    slider: 'स्लाइडर बनाएँ:', value: '{name} का मान', min: 'से', max: 'तक', step: 'अंतराल', play: '{name} चलाएँ', stop: '{name} रोकें', symbols: 'चिह्न', piece: 'खंडशः',
    points: 'मुख्य बिंदु', table: 'तालिका', view: 'दृश्य', save: 'चित्र',
    root: 'मूल', maximum: 'उच्चिष्ठ', minimum: 'निम्निष्ठ', meets: '{name} से मिलता है', start: 'y अक्ष को काटता है', asymptote: 'ऊर्ध्वाधर अनंतस्पर्शी', hole: 'रिक्त बिंदु', jump: 'उछाल', same: '{name} जैसा ही वक्र', flat: 'यह एक पूरे हिस्से में शून्य है।', dense: 'इस पैमाने पर इतने सारे विराम हैं कि सूची नहीं बनाई जा सकती।',
    none: 'इस दायरे में कोई मुख्य बिंदु नहीं है।', pick: 'मुख्य बिंदु देखने के लिए कोई फलन चुनें।', note: 'ये दिख रहे दायरे में संख्यात्मक विधि से निकाले गए हैं। इसके बाहर और भी हो सकते हैं।',
    tableFrom: 'शुरुआत', tableStep: 'अंतराल', tableMore: 'और पंक्तियाँ', undefined: 'अपरिभाषित',
    zoomIn: 'बड़ा करें', zoomOut: 'छोटा करें', home: 'शुरुआती दृश्य पर लौटें', square: 'दोनों अक्षों पर समान पैमाना', angles: 'कोण', degrees: 'डिग्री', radians: 'रेडियन', pi: 'क्षैतिज अक्ष π के गुणजों में', xRange: 'क्षैतिज दायरा', yRange: 'ऊर्ध्वाधर दायरा', to: 'से',
    saveLight: 'हल्की पृष्ठभूमि पर सहेजें', saveDark: 'गहरी पृष्ठभूमि पर सहेजें', saveNote: 'दिख रहे दायरे का PNG चित्र, व्यंजकों के साथ।',
    example: 'किसी उदाहरण से शुरू करें', examples: { parabola: 'परवलय और रेखा', wave: 'स्लाइडर वाली तरंग', pieces: 'खंडशः फलन', breaks: 'अनंतस्पर्शी और रिक्त बिंदु', growth: 'चरघातांकी और लघुगणक' },
    canvas: '{list} का ग्राफ़। क्षैतिज दायरा {a} से {b} और ऊर्ध्वाधर {c} से {d} तक।', empty: 'खाली ग्राफ़', keys: 'तीर कुंजियाँ ग्राफ़ को खिसकाती हैं, प्लस और माइनस पैमाना बदलते हैं, और शून्य शुरुआती दृश्य पर लौटाता है।',
    help: 'कैसे लिखें', helpItems: ['गुणा का चिह्न छोड़ा जा सकता है: 2x, x(x+1)।', 'बाकी अक्षर स्लाइडर बन जाते हैं: a x + b।', 'खंडशः फलन: {x<0: −x; x≥0: x²}। फलन के बाद की शर्त उसे सीमित करती है: x² {x>0}।', 'बिंदु (1; 2) और ऊर्ध्वाधर रेखा x = 3 लिखी जाती है।', 'नाम देने पर दूसरी पंक्तियाँ उसे इस्तेमाल कर सकती हैं: f(x) = x², फिर f(x+1)।'],
    keep: 'इस पेज का पता ग्राफ़ को सँभाले रखता है। लौटने या साझा करने के लिए उसे कॉपी करना काफ़ी है।', unknown: '“{name}” का अभी कोई मान नहीं है।', twice: '“{name}” पहले से परिभाषित है।', circular: 'यह व्यंजक ख़ुद पर निर्भर है।', noscript: 'Graph Studio को JavaScript की ज़रूरत है।',
    about: 'वक्र टुकड़ों में बनाए जाते हैं: वे अपने प्रांत के किनारे पर रुकते हैं और अनंतस्पर्शी या उछाल के दोनों सिरों को कभी नहीं जोड़ते।',
  },
};

const ar: StudioText = {
  nav: 'مساحات العمل', dark: 'الوضع الداكن', light: 'الوضع الفاتح',
  workspaces: {
    graph: { name: 'Graph Studio', lead: 'رسم الدوال وتحريك معاملاتها ورؤية مواضع التقاطع والقيم القصوى والانقطاع.', words: 'رسم بياني دالة منحنى قطع مكافئ جيب جذور تقاطع جدول' },
    geometry: { name: 'Geometry Studio', lead: 'نقاط ومستقيمات ودوائر تحافظ على علاقاتها عند تحريكها.', words: 'هندسة إنشاء مثلث فرجار مسطرة عمودي موازٍ زاوية' },
    data: { name: 'البيانات', lead: 'جدولك الخاص مع ملخصه ورسومه واتجاهاته.', words: 'إحصاء بيانات جدول مدرج تكراري صندوق انتشار انحدار ارتباط متوسط ربيع' },
    algebra: { name: 'الجبر', lead: 'معادلات وأنظمة ومصفوفات وتعابير، بحلول دقيقة ومُتحقق منها.', words: 'جبر' },
    calculus: { name: 'التفاضل والتكامل', lead: 'مشتقات وتكاملات ونهايات ومتسلسلات، مع الخطوات والرسوم.', words: 'تفاضل تكامل' },
    calculators: { name: 'الحاسبات', lead: 'الأعداد والهندسة والمال والوقت، مع الصيغة وخطوات الحساب.', words: 'حاسبة' },
    converters: { name: 'المحوّلات', lead: 'الطول والكتلة والحرارة وخمسة أنواع أخرى، بكل الوحدات معًا.', words: 'تحويل وحدات' },
  },
  graph: {
    open: 'فتح Graph Studio', lines: 'التعابير', line: 'التعبير {n}', add: 'إضافة تعبير', remove: 'حذف التعبير {n}', hide: 'إخفاء التعبير {n}', show: 'إظهار التعبير {n}', placeholder: 'كتابة دالة',
    slider: 'إنشاء شريط تمرير:', value: 'قيمة {name}', min: 'من', max: 'إلى', step: 'الخطوة', play: 'تحريك {name}', stop: 'إيقاف {name}', symbols: 'الرموز', piece: 'متعددة التعريف',
    points: 'النقاط المهمة', table: 'الجدول', view: 'العرض', save: 'الصورة',
    root: 'جذر', maximum: 'قيمة عظمى', minimum: 'قيمة صغرى', meets: 'يتقاطع مع {name}', start: 'يقطع المحور y', asymptote: 'خط مقارب رأسي', hole: 'فجوة', jump: 'قفزة', same: 'المنحنى نفسه مثل {name}', flat: 'قيمتها صفر على امتداد مجال كامل.', dense: 'الانقطاعات أكثر من أن تُسرد بهذا المقياس.',
    none: 'لا توجد نقاط مهمة في هذه النافذة.', pick: 'يلزم اختيار دالة لعرض نقاطها المهمة.', note: 'حُسبت عدديًا داخل النافذة الظاهرة، وقد توجد نقاط أخرى خارجها.',
    tableFrom: 'البداية', tableStep: 'الخطوة', tableMore: 'صفوف أكثر', undefined: 'غير معرّفة',
    zoomIn: 'تكبير', zoomOut: 'تصغير', home: 'العودة إلى البداية', square: 'المقياس نفسه على المحورين', angles: 'الزوايا', degrees: 'درجات', radians: 'راديان', pi: 'المحور الأفقي بمضاعفات π', xRange: 'النافذة الأفقية', yRange: 'النافذة الرأسية', to: 'إلى',
    saveLight: 'حفظ بخلفية فاتحة', saveDark: 'حفظ بخلفية داكنة', saveNote: 'صورة PNG للنافذة الظاهرة مع تعابيرها.',
    example: 'البدء بمثال', examples: { parabola: 'قطع مكافئ ومستقيم', wave: 'موجة بأشرطة تمرير', pieces: 'دالة متعددة التعريف', breaks: 'خطوط مقاربة وفجوات', growth: 'دالة أسية ولوغاريتم' },
    canvas: 'رسم بياني: {list}. النافذة الأفقية من {a} إلى {b}، والرأسية من {c} إلى {d}.', empty: 'رسم بياني فارغ', keys: 'تحرّك الأسهم الرسم، ويغيّر الزائد والناقص المقياس، ويعيده الصفر إلى البداية.',
    help: 'طريقة الكتابة', helpItems: ['يمكن حذف علامة الضرب: 2x و x(x+1).', 'تصبح الحروف الأخرى أشرطة تمرير: a x + b.', 'دالة متعددة التعريف: {x<0: −x; x≥0: x²}. والشرط بعد الدالة يحدّ مجالها: x² {x>0}.', 'تُكتب النقطة (1; 2) والمستقيم الرأسي x = 3.', 'تسمية الدالة تتيح استخدامها في أسطر أخرى: f(x) = x² ثم f(x+1).'],
    keep: 'يحفظ عنوان هذه الصفحة الرسم، ويكفي نسخه للعودة إليه أو مشاركته.', unknown: 'لا توجد قيمة لـ «{name}» بعد.', twice: '«{name}» معرّف من قبل.', circular: 'يعتمد هذا التعبير على نفسه.', noscript: 'يحتاج Graph Studio إلى JavaScript.',
    about: 'تُرسم المنحنيات على أجزاء: تتوقف عند حدود مجالها ولا تصل أبدًا بين جانبي خط مقارب أو قفزة.',
  },
};
export const studioText: Record<Locale, StudioText> = { en, 'zh-hans': zhHans, hi, es, ar };
