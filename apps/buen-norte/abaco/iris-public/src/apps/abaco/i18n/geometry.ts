import type { Locale } from '../../../i18n/locales';

const en = {
  tools: { select: 'Move', point: 'Point', segment: 'Segment', line: 'Line', ray: 'Ray', polygon: 'Polygon', regular: 'Regular polygon', circle: 'Circle', compass: 'Circle by radius', round: 'Through three points', mid: 'Midpoint', meet: 'Intersection', parallel: 'Parallel', perpendicular: 'Perpendicular', mediatrix: 'Perpendicular bisector', bisector: 'Angle bisector', tangent: 'Tangents', center: 'Triangle centre', distance: 'Distance', angle: 'Angle', mirror: 'Reflect', rotate: 'Rotate', translate: 'Translate', scale: 'Scale' },
  how: {
    select: 'Drag a point to move it, and everything built on it follows. Dragging the background moves the view.', point: 'Place it anywhere, or on a line or a circle to keep it there.', segment: 'Choose its two ends.', line: 'Choose two points.', ray: 'Choose where it starts and another point.', polygon: 'Choose its corners and then the first one again.', regular: 'Choose the two ends of one side.', circle: 'Choose the centre and a point on the circle.', compass: 'Choose the centre.', round: 'Choose three points.',
    mid: 'Choose two points.', meet: 'Choose two objects, or the place where they cross.', parallel: 'Choose a point and then a line.', perpendicular: 'Choose a point and then a line.', mediatrix: 'Choose two points.', bisector: 'Choose three points. The second one is the corner.', tangent: 'Choose a point and then a circle.', center: 'Choose the three corners.', distance: 'Choose two points.', angle: 'Choose three points. The second one is the corner.',
    mirror: 'Choose what to reflect and then a line or a point.', rotate: 'Choose what to rotate and then the centre.', translate: 'Choose what to move and then where the movement starts and ends.', scale: 'Choose what to scale and then the centre.',
  },
  /** {a}, {b}, {c} are the names of what it was made from; {v}, a figure. */
  made: { point: 'Free point', on: 'Point on {a}', mid: 'Midpoint of {a} and {b}', meet: 'Intersection of {a} and {b}', segment: 'Segment {a}{b}', line: 'Line {a}{b}', ray: 'Ray {a}{b}', parallel: 'Parallel to {b} through {a}', perpendicular: 'Perpendicular to {b} through {a}', mediatrix: 'Perpendicular bisector of {a}{b}', bisector: 'Bisector of angle {a}{b}{c}', tangent: 'Tangent to {b} from {a}', circle: 'Circle with centre {a} through {b}', compass: 'Circle with centre {a}', round: 'Circle through {a}, {b} and {c}', polygon: 'Polygon {all}', regular: 'Regular polygon on {a}{b}', angle: 'Angle {a}{b}{c}', distance: 'Distance from {a} to {b}', mirror: 'Reflection of {a} in {b}', rotate: 'Rotation of {a} about {b}', translate: 'Translation of {a} from {b} to {c}', scale: '{a} scaled from {b}' },
  centers: ['Centroid', 'Circumcentre', 'Incentre', 'Orthocentre'],
  groups: { draw: 'Draw', build: 'Construct', measure: 'Measure', move: 'Transform' },
  values: { radius: 'Radius', sides: 'Number of sides', degrees: 'Degrees', factor: 'Factor' },
  l: {
    objects: 'Objects', none: 'Nothing drawn yet. Choose a tool, or start with an example.', coordinates: 'Coordinates', length: 'Length', radius: 'Radius', circumference: 'Circumference', area: 'Area', perimeter: 'Perimeter', equation: 'Equation', crossed: 'Its sides cross, so it has no single area.', missing: 'It doesn’t exist in this position.', place: 'Place at these coordinates', badPlace: 'Write two figures, such as {example}.', badValue: 'Check this figure.',
    hide: 'Hide {name}', show: 'Show {name}', drop: 'Delete {name} and what depends on it', undo: 'Undo', redo: 'Redo', clear: 'Clear everything', close: 'Close the polygon', which: 'Centre', chosen: 'Chosen: {list}', apart: 'They don’t meet in this position.', inside: 'There are no tangents from inside the circle.', full: 'This construction has reached {n} objects, the maximum.',
    view: 'View', grid: 'Grid and axes', snap: 'Snap points to the grid', names: 'Show names', example: 'Start with an example', rounded: 'Measures are rounded to six figures.', canvas: 'Construction with {n} objects. {list}', keys: 'Arrow keys move the chosen point, or the view if there is none. Plus and minus change the scale, zero goes back to the start, Delete removes and Escape cancels.', noscript: 'Geometry Studio needs JavaScript.',
    about: 'A construction remembers how it was made. A midpoint goes on being the midpoint and a perpendicular goes on being perpendicular, wherever the points go.',
  },
  examples: { euler: 'Euler’s line', thales: 'Thales’ theorem', pythagoras: 'Squares on a right triangle', square: 'A square with ruler and compass', kaleidoscope: 'Kaleidoscope' },
} as const;
type Same<T> = { readonly [K in keyof T]: T[K] extends string ? string : T[K] extends readonly string[] ? readonly string[] : Same<T[K]> };
export type GeometryText = Same<typeof en>;

const es: GeometryText = {
  tools: { select: 'Mover', point: 'Punto', segment: 'Segmento', line: 'Recta', ray: 'Semirrecta', polygon: 'Polígono', regular: 'Polígono regular', circle: 'Circunferencia', compass: 'Circunferencia por radio', round: 'Por tres puntos', mid: 'Punto medio', meet: 'Intersección', parallel: 'Paralela', perpendicular: 'Perpendicular', mediatrix: 'Mediatriz', bisector: 'Bisectriz', tangent: 'Tangentes', center: 'Centro del triángulo', distance: 'Distancia', angle: 'Ángulo', mirror: 'Reflejar', rotate: 'Girar', translate: 'Trasladar', scale: 'Cambiar de tamaño' },
  how: {
    select: 'Arrastrar un punto para moverlo: todo lo construido sobre él lo sigue. Arrastrar el fondo mueve la vista.', point: 'Colocarlo en cualquier lugar, o sobre una recta o una circunferencia para que quede en ella.', segment: 'Elegir sus dos extremos.', line: 'Elegir dos puntos.', ray: 'Elegir dónde empieza y otro punto.', polygon: 'Elegir sus vértices y después otra vez el primero.', regular: 'Elegir los dos extremos de un lado.', circle: 'Elegir el centro y un punto de la circunferencia.', compass: 'Elegir el centro.', round: 'Elegir tres puntos.',
    mid: 'Elegir dos puntos.', meet: 'Elegir dos objetos, o el lugar donde se cruzan.', parallel: 'Elegir un punto y después una recta.', perpendicular: 'Elegir un punto y después una recta.', mediatrix: 'Elegir dos puntos.', bisector: 'Elegir tres puntos. El segundo es el vértice.', tangent: 'Elegir un punto y después una circunferencia.', center: 'Elegir los tres vértices.', distance: 'Elegir dos puntos.', angle: 'Elegir tres puntos. El segundo es el vértice.',
    mirror: 'Elegir qué reflejar y después una recta o un punto.', rotate: 'Elegir qué girar y después el centro.', translate: 'Elegir qué trasladar y después dónde empieza y termina el movimiento.', scale: 'Elegir qué cambiar de tamaño y después el centro.',
  },
  made: { point: 'Punto libre', on: 'Punto sobre {a}', mid: 'Punto medio de {a} y {b}', meet: 'Intersección de {a} y {b}', segment: 'Segmento {a}{b}', line: 'Recta {a}{b}', ray: 'Semirrecta {a}{b}', parallel: 'Paralela a {b} por {a}', perpendicular: 'Perpendicular a {b} por {a}', mediatrix: 'Mediatriz de {a}{b}', bisector: 'Bisectriz del ángulo {a}{b}{c}', tangent: 'Tangente a {b} desde {a}', circle: 'Circunferencia con centro {a} por {b}', compass: 'Circunferencia con centro {a}', round: 'Circunferencia por {a}, {b} y {c}', polygon: 'Polígono {all}', regular: 'Polígono regular sobre {a}{b}', angle: 'Ángulo {a}{b}{c}', distance: 'Distancia de {a} a {b}', mirror: 'Reflejo de {a} en {b}', rotate: 'Giro de {a} alrededor de {b}', translate: 'Traslación de {a} desde {b} hasta {c}', scale: '{a} a otra escala desde {b}' },
  centers: ['Baricentro', 'Circuncentro', 'Incentro', 'Ortocentro'],
  groups: { draw: 'Dibujar', build: 'Construir', measure: 'Medir', move: 'Transformar' },
  values: { radius: 'Radio', sides: 'Cantidad de lados', degrees: 'Grados', factor: 'Factor' },
  l: {
    objects: 'Objetos', none: 'Todavía no hay nada dibujado. Elegir una herramienta o empezar con un ejemplo.', coordinates: 'Coordenadas', length: 'Longitud', radius: 'Radio', circumference: 'Longitud de la circunferencia', area: 'Área', perimeter: 'Perímetro', equation: 'Ecuación', crossed: 'Sus lados se cruzan, así que no tiene una única área.', missing: 'No existe en esta posición.', place: 'Colocar en estas coordenadas', badPlace: 'Escribir dos números, por ejemplo {example}.', badValue: 'Revisar este número.',
    hide: 'Ocultar {name}', show: 'Mostrar {name}', drop: 'Borrar {name} y lo que depende de él', undo: 'Deshacer', redo: 'Rehacer', clear: 'Borrar todo', close: 'Cerrar el polígono', which: 'Centro', chosen: 'Elegido: {list}', apart: 'No se cruzan en esta posición.', inside: 'Desde dentro de la circunferencia no hay tangentes.', full: 'La construcción llegó a {n} objetos, el máximo.',
    view: 'Vista', grid: 'Cuadrícula y ejes', snap: 'Ajustar los puntos a la cuadrícula', names: 'Mostrar los nombres', example: 'Empezar con un ejemplo', rounded: 'Las medidas se redondean a seis cifras.', canvas: 'Construcción con {n} objetos. {list}', keys: 'Las flechas mueven el punto elegido, o la vista si no hay ninguno. Más y menos cambian la escala, cero vuelve al inicio, Suprimir borra y Escape cancela.', noscript: 'Geometry Studio necesita JavaScript.',
    about: 'Una construcción recuerda cómo se hizo. Un punto medio sigue siendo el punto medio y una perpendicular sigue siendo perpendicular, vayan donde vayan los puntos.',
  },
  examples: { euler: 'Recta de Euler', thales: 'Teorema de Tales', pythagoras: 'Cuadrados sobre un triángulo rectángulo', square: 'Un cuadrado con regla y compás', kaleidoscope: 'Caleidoscopio' },
};

const zhHans: GeometryText = {
  tools: { select: '移动', point: '点', segment: '线段', line: '直线', ray: '射线', polygon: '多边形', regular: '正多边形', circle: '圆', compass: '按半径画圆', round: '过三点的圆', mid: '中点', meet: '交点', parallel: '平行线', perpendicular: '垂线', mediatrix: '垂直平分线', bisector: '角平分线', tangent: '切线', center: '三角形的心', distance: '距离', angle: '角', mirror: '对称', rotate: '旋转', translate: '平移', scale: '缩放' },
  how: {
    select: '拖动一个点即可移动它，以它为基础的图形会随之变化。拖动背景可移动视图。', point: '可放在任意位置，也可放在直线或圆上使其保持在上面。', segment: '选择两个端点。', line: '选择两个点。', ray: '选择起点和另一个点。', polygon: '依次选择各顶点，最后再选第一个点。', regular: '选择一条边的两个端点。', circle: '选择圆心和圆上的一点。', compass: '选择圆心。', round: '选择三个点。',
    mid: '选择两个点。', meet: '选择两个对象，或直接选择它们相交之处。', parallel: '先选择一个点，再选择一条直线。', perpendicular: '先选择一个点，再选择一条直线。', mediatrix: '选择两个点。', bisector: '选择三个点，第二个是角的顶点。', tangent: '先选择一个点，再选择一个圆。', center: '选择三个顶点。', distance: '选择两个点。', angle: '选择三个点，第二个是角的顶点。',
    mirror: '先选择要对称的对象，再选择一条直线或一个点。', rotate: '先选择要旋转的对象，再选择中心。', translate: '先选择要平移的对象，再选择移动的起点和终点。', scale: '先选择要缩放的对象，再选择中心。',
  },
  made: { point: '自由点', on: '{a} 上的点', mid: '{a} 与 {b} 的中点', meet: '{a} 与 {b} 的交点', segment: '线段 {a}{b}', line: '直线 {a}{b}', ray: '射线 {a}{b}', parallel: '过 {a} 且平行于 {b} 的直线', perpendicular: '过 {a} 且垂直于 {b} 的直线', mediatrix: '{a}{b} 的垂直平分线', bisector: '角 {a}{b}{c} 的平分线', tangent: '从 {a} 到 {b} 的切线', circle: '以 {a} 为圆心且过 {b} 的圆', compass: '以 {a} 为圆心的圆', round: '过 {a}、{b}、{c} 的圆', polygon: '多边形 {all}', regular: '以 {a}{b} 为边的正多边形', angle: '角 {a}{b}{c}', distance: '{a} 到 {b} 的距离', mirror: '{a} 关于 {b} 的对称图形', rotate: '{a} 绕 {b} 旋转', translate: '{a} 从 {b} 到 {c} 的平移', scale: '{a} 以 {b} 为中心的缩放' },
  centers: ['重心', '外心', '内心', '垂心'],
  groups: { draw: '绘制', build: '作图', measure: '测量', move: '变换' },
  values: { radius: '半径', sides: '边数', degrees: '度数', factor: '倍数' },
  l: {
    objects: '对象', none: '还没有图形。请选择一个工具，或从示例开始。', coordinates: '坐标', length: '长度', radius: '半径', circumference: '周长', area: '面积', perimeter: '周长', equation: '方程', crossed: '它的边互相交叉，因此没有唯一的面积。', missing: '在当前位置不存在。', place: '放在此坐标', badPlace: '请输入两个数，例如 {example}。', badValue: '请检查这个数。',
    hide: '隐藏 {name}', show: '显示 {name}', drop: '删除 {name} 及依赖它的对象', undo: '撤销', redo: '重做', clear: '全部清除', close: '闭合多边形', which: '哪个心', chosen: '已选：{list}', apart: '在当前位置它们不相交。', inside: '从圆内无法作切线。', full: '作图已达到 {n} 个对象的上限。',
    view: '视图', grid: '网格与坐标轴', snap: '点吸附到网格', names: '显示名称', example: '从示例开始', rounded: '测量值保留六位有效数字。', canvas: '作图包含 {n} 个对象。{list}', keys: '方向键移动所选的点，未选时移动视图。加号和减号改变比例，零回到起始位置，Delete 删除，Esc 取消。', noscript: 'Geometry Studio 需要 JavaScript。',
    about: '作图会记住它的做法。无论点移到哪里，中点始终是中点，垂线始终垂直。',
  },
  examples: { euler: '欧拉线', thales: '泰勒斯定理', pythagoras: '直角三角形各边上的正方形', square: '尺规作正方形', kaleidoscope: '万花筒' },
};

const hi: GeometryText = {
  tools: { select: 'खिसकाएँ', point: 'बिंदु', segment: 'रेखाखंड', line: 'रेखा', ray: 'किरण', polygon: 'बहुभुज', regular: 'सम बहुभुज', circle: 'वृत्त', compass: 'त्रिज्या से वृत्त', round: 'तीन बिंदुओं से', mid: 'मध्यबिंदु', meet: 'प्रतिच्छेद', parallel: 'समांतर', perpendicular: 'लंब', mediatrix: 'लंब समद्विभाजक', bisector: 'कोण समद्विभाजक', tangent: 'स्पर्श रेखाएँ', center: 'त्रिभुज का केंद्र', distance: 'दूरी', angle: 'कोण', mirror: 'परावर्तन', rotate: 'घुमाएँ', translate: 'स्थानांतरण', scale: 'आकार बदलें' },
  how: {
    select: 'बिंदु को खींचकर हिलाएँ, उस पर बनी हर चीज़ साथ चलती है। पृष्ठभूमि खींचने से दृश्य हिलता है।', point: 'कहीं भी रखें, या किसी रेखा या वृत्त पर ताकि वह उसी पर रहे।', segment: 'दोनों सिरे चुनें।', line: 'दो बिंदु चुनें।', ray: 'शुरुआत और एक और बिंदु चुनें।', polygon: 'सभी शीर्ष चुनें और फिर पहला शीर्ष दोबारा।', regular: 'एक भुजा के दोनों सिरे चुनें।', circle: 'केंद्र और वृत्त पर एक बिंदु चुनें।', compass: 'केंद्र चुनें।', round: 'तीन बिंदु चुनें।',
    mid: 'दो बिंदु चुनें।', meet: 'दो वस्तुएँ चुनें, या वह जगह जहाँ वे मिलती हैं।', parallel: 'एक बिंदु और फिर एक रेखा चुनें।', perpendicular: 'एक बिंदु और फिर एक रेखा चुनें।', mediatrix: 'दो बिंदु चुनें।', bisector: 'तीन बिंदु चुनें। दूसरा बिंदु शीर्ष है।', tangent: 'एक बिंदु और फिर एक वृत्त चुनें।', center: 'तीनों शीर्ष चुनें।', distance: 'दो बिंदु चुनें।', angle: 'तीन बिंदु चुनें। दूसरा बिंदु शीर्ष है।',
    mirror: 'जिसे परावर्तित करना है वह चुनें, फिर एक रेखा या बिंदु।', rotate: 'जिसे घुमाना है वह चुनें, फिर केंद्र।', translate: 'जिसे खिसकाना है वह चुनें, फिर गति की शुरुआत और अंत।', scale: 'जिसका आकार बदलना है वह चुनें, फिर केंद्र।',
  },
  made: { point: 'स्वतंत्र बिंदु', on: '{a} पर बिंदु', mid: '{a} और {b} का मध्यबिंदु', meet: '{a} और {b} का प्रतिच्छेद', segment: 'रेखाखंड {a}{b}', line: 'रेखा {a}{b}', ray: 'किरण {a}{b}', parallel: '{a} से होकर {b} के समांतर', perpendicular: '{a} से होकर {b} पर लंब', mediatrix: '{a}{b} का लंब समद्विभाजक', bisector: 'कोण {a}{b}{c} का समद्विभाजक', tangent: '{a} से {b} की स्पर्श रेखा', circle: 'केंद्र {a}, {b} से गुज़रता वृत्त', compass: 'केंद्र {a} वाला वृत्त', round: '{a}, {b} और {c} से गुज़रता वृत्त', polygon: 'बहुभुज {all}', regular: '{a}{b} पर सम बहुभुज', angle: 'कोण {a}{b}{c}', distance: '{a} से {b} की दूरी', mirror: '{b} में {a} का परावर्तन', rotate: '{b} के चारों ओर {a} का घूर्णन', translate: '{b} से {c} तक {a} का स्थानांतरण', scale: '{b} से {a} का बदला आकार' },
  centers: ['केंद्रक', 'परिकेंद्र', 'अंतःकेंद्र', 'लंबकेंद्र'],
  groups: { draw: 'बनाएँ', build: 'रचना', measure: 'मापें', move: 'रूपांतरण' },
  values: { radius: 'त्रिज्या', sides: 'भुजाओं की संख्या', degrees: 'अंश', factor: 'गुणक' },
  l: {
    objects: 'वस्तुएँ', none: 'अभी कुछ नहीं बना है। कोई टूल चुनें या उदाहरण से शुरू करें।', coordinates: 'निर्देशांक', length: 'लंबाई', radius: 'त्रिज्या', circumference: 'परिधि', area: 'क्षेत्रफल', perimeter: 'परिमाप', equation: 'समीकरण', crossed: 'इसकी भुजाएँ एक-दूसरे को काटती हैं, इसलिए इसका एक ही क्षेत्रफल नहीं है।', missing: 'इस स्थिति में यह मौजूद नहीं है।', place: 'इन निर्देशांकों पर रखें', badPlace: 'दो संख्याएँ लिखें, जैसे {example}।', badValue: 'यह संख्या जाँचें।',
    hide: '{name} छिपाएँ', show: '{name} दिखाएँ', drop: '{name} और उस पर निर्भर चीज़ें हटाएँ', undo: 'पूर्ववत करें', redo: 'फिर से करें', clear: 'सब मिटाएँ', close: 'बहुभुज पूरा करें', which: 'केंद्र', chosen: 'चुना गया: {list}', apart: 'इस स्थिति में ये नहीं मिलते।', inside: 'वृत्त के अंदर से स्पर्श रेखा नहीं बनती।', full: 'रचना में अधिकतम {n} वस्तुएँ हो गई हैं।',
    view: 'दृश्य', grid: 'ग्रिड और अक्ष', snap: 'बिंदुओं को ग्रिड पर बैठाएँ', names: 'नाम दिखाएँ', example: 'उदाहरण से शुरू करें', rounded: 'माप छह अंकों तक पूर्णांकित हैं।', canvas: '{n} वस्तुओं वाली रचना। {list}', keys: 'तीर कुंजियाँ चुने हुए बिंदु को हिलाती हैं, या कोई न चुना हो तो दृश्य को। धन और ऋण से पैमाना बदलता है, शून्य से शुरुआत पर लौटते हैं, Delete हटाता है और Escape रद्द करता है।', noscript: 'Geometry Studio के लिए JavaScript ज़रूरी है।',
    about: 'रचना याद रखती है कि वह कैसे बनी। बिंदु कहीं भी जाएँ, मध्यबिंदु मध्यबिंदु ही रहता है और लंब लंब ही।',
  },
  examples: { euler: 'ऑयलर रेखा', thales: 'थेल्स का प्रमेय', pythagoras: 'समकोण त्रिभुज पर वर्ग', square: 'पैमाने और परकार से वर्ग', kaleidoscope: 'बहुरूपदर्शी' },
};

const ar: GeometryText = {
  tools: { select: 'تحريك', point: 'نقطة', segment: 'قطعة مستقيمة', line: 'مستقيم', ray: 'نصف مستقيم', polygon: 'مضلع', regular: 'مضلع منتظم', circle: 'دائرة', compass: 'دائرة بنصف قطر', round: 'عبر ثلاث نقاط', mid: 'نقطة المنتصف', meet: 'تقاطع', parallel: 'موازٍ', perpendicular: 'عمودي', mediatrix: 'المنصف العمودي', bisector: 'منصف الزاوية', tangent: 'مماسات', center: 'مركز المثلث', distance: 'المسافة', angle: 'زاوية', mirror: 'انعكاس', rotate: 'دوران', translate: 'إزاحة', scale: 'تغيير الحجم' },
  how: {
    select: 'اسحب نقطة لتحريكها فيتبعها كل ما بُني عليها. وسحب الخلفية يحرك العرض.', point: 'ضعها في أي مكان، أو على مستقيم أو دائرة لتبقى عليه.', segment: 'اختر طرفيها.', line: 'اختر نقطتين.', ray: 'اختر نقطة البداية ونقطة أخرى.', polygon: 'اختر رؤوسه ثم الرأس الأول مرة أخرى.', regular: 'اختر طرفي أحد أضلاعه.', circle: 'اختر المركز ونقطة على الدائرة.', compass: 'اختر المركز.', round: 'اختر ثلاث نقاط.',
    mid: 'اختر نقطتين.', meet: 'اختر شكلين، أو موضع تقاطعهما.', parallel: 'اختر نقطة ثم مستقيمًا.', perpendicular: 'اختر نقطة ثم مستقيمًا.', mediatrix: 'اختر نقطتين.', bisector: 'اختر ثلاث نقاط، والثانية هي الرأس.', tangent: 'اختر نقطة ثم دائرة.', center: 'اختر الرؤوس الثلاثة.', distance: 'اختر نقطتين.', angle: 'اختر ثلاث نقاط، والثانية هي الرأس.',
    mirror: 'اختر ما تريد عكسه ثم مستقيمًا أو نقطة.', rotate: 'اختر ما تريد تدويره ثم المركز.', translate: 'اختر ما تريد إزاحته ثم بداية الحركة ونهايتها.', scale: 'اختر ما تريد تغيير حجمه ثم المركز.',
  },
  made: { point: 'نقطة حرة', on: 'نقطة على {a}', mid: 'منتصف {a} و{b}', meet: 'تقاطع {a} و{b}', segment: 'القطعة {a}{b}', line: 'المستقيم {a}{b}', ray: 'نصف المستقيم {a}{b}', parallel: 'موازٍ لـ {b} يمر بـ {a}', perpendicular: 'عمودي على {b} يمر بـ {a}', mediatrix: 'المنصف العمودي لـ {a}{b}', bisector: 'منصف الزاوية {a}{b}{c}', tangent: 'مماس لـ {b} من {a}', circle: 'دائرة مركزها {a} تمر بـ {b}', compass: 'دائرة مركزها {a}', round: 'دائرة تمر بـ {a} و{b} و{c}', polygon: 'المضلع {all}', regular: 'مضلع منتظم على {a}{b}', angle: 'الزاوية {a}{b}{c}', distance: 'المسافة من {a} إلى {b}', mirror: 'انعكاس {a} في {b}', rotate: 'دوران {a} حول {b}', translate: 'إزاحة {a} من {b} إلى {c}', scale: '{a} بحجم آخر من {b}' },
  centers: ['مركز الثقل', 'مركز الدائرة المحيطة', 'مركز الدائرة الداخلية', 'ملتقى الارتفاعات'],
  groups: { draw: 'رسم', build: 'إنشاء', measure: 'قياس', move: 'تحويل' },
  values: { radius: 'نصف القطر', sides: 'عدد الأضلاع', degrees: 'الدرجات', factor: 'المعامل' },
  l: {
    objects: 'الأشكال', none: 'لا يوجد رسم بعد. اختر أداة أو ابدأ بمثال.', coordinates: 'الإحداثيات', length: 'الطول', radius: 'نصف القطر', circumference: 'المحيط', area: 'المساحة', perimeter: 'المحيط', equation: 'المعادلة', crossed: 'أضلاعه متقاطعة، لذلك ليست له مساحة واحدة.', missing: 'غير موجود في هذا الوضع.', place: 'وضعها عند هذه الإحداثيات', badPlace: 'اكتب عددين، مثل {example}.', badValue: 'راجع هذا العدد.',
    hide: 'إخفاء {name}', show: 'إظهار {name}', drop: 'حذف {name} وما يعتمد عليه', undo: 'تراجع', redo: 'إعادة', clear: 'مسح الكل', close: 'إغلاق المضلع', which: 'المركز', chosen: 'المختار: {list}', apart: 'لا يتقاطعان في هذا الوضع.', inside: 'لا توجد مماسات من داخل الدائرة.', full: 'بلغ الإنشاء الحد الأقصى وهو {n} شكل.',
    view: 'العرض', grid: 'الشبكة والمحاور', snap: 'محاذاة النقاط مع الشبكة', names: 'إظهار الأسماء', example: 'البدء بمثال', rounded: 'القياسات مقرّبة إلى ستة أرقام.', canvas: 'إنشاء يحتوي على {n} شكل. {list}', keys: 'تحرك الأسهم النقطة المختارة، أو العرض إن لم تُختر نقطة. وتغيّر علامتا الزائد والناقص المقياس، ويعيد الصفر البداية، ويحذف مفتاح Delete ويلغي Escape.', noscript: 'يحتاج Geometry Studio إلى JavaScript.',
    about: 'يتذكر الإنشاء كيف صُنع. تبقى نقطة المنتصف في المنتصف ويبقى العمودي عموديًا أينما ذهبت النقاط.',
  },
  examples: { euler: 'مستقيم أويلر', thales: 'مبرهنة طاليس', pythagoras: 'مربعات على مثلث قائم', square: 'مربع بالمسطرة والفرجار', kaleidoscope: 'مشكال' },
};
export const geometryText: Record<Locale, GeometryText> = { en, 'zh-hans': zhHans, hi, es, ar };
