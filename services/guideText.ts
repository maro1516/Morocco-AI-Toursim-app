// MSJ-487: the offline guide's own sentences (services/guide.ts guideItinerary) in the reader's language.
// Only the template sentences are translated: place names, highlights and descriptions come from
// data/morocco.json and stay as stored, and every number and fact is the same in every language.
// English must stay word for word what the guide wrote before (tests and prerender rely on it).
import type { Lang } from './i18n';
import type { Travellers, TripPurpose } from './guide';

export interface SummaryInput { style: string; travellers?: Travellers; purpose?: TripPurpose; stops: number }

export interface GuideText {
  withinCity: string;
  dayTrip: (city: string, km: number) => string;
  dayTripCommute: string;
  flightLeg: (from: string, km: number) => string;
  trainLeg: (from: string, km: number) => string;
  roadLeg: (from: string, km: number) => string;
  hot: string;
  snow: string;
  medWinter: string;
  /** Slower days for a long stay, by style or profile; `default` when none fits. */
  slow: Record<string, string[]>;
  title: (days: number, cities: string[]) => string;
  summary: (s: SummaryInput) => string;
  leftOut: (days: number, names: string[]) => string;
  longLeg: (km: number) => string;
  lotOfDriving: (km: number, days: number) => string;
  advice: string[];
  family: string; solo: string; familyVisit: string; spiritual: string; backpacker: string; summer: string; winter: string;
}

const en: GuideText = {
  withinCity: 'Within the city',
  dayTrip: (city, km) => `Day trip to ${city} (${km} km)`,
  dayTripCommute: 'Day trip by grand taxi or with a driver',
  flightLeg: (from, km) => `Long transfer from ${from} (about ${km} km by road): a domestic flight is usually quicker`,
  trainLeg: (from, km) => `From ${from} by ONCF train (about ${km} km)`,
  roadLeg: (from, km) => `From ${from}, about ${km} km by road: CTM or Supratours bus, grand taxi or a driver`,
  hot: 'Very hot in summer: visit early morning and late afternoon, rest at midday.',
  snow: 'Snow and frost in winter: summits need crampons and a licensed mountain guide.',
  medWinter: 'The Mediterranean is cold in winter: walks and seafood rather than swimming.',
  slow: {
    adventure: ['Sunrise walk in the hills with a local guide', 'Bike or quad ride on the outskirts (book with a licensed operator)', 'Rest day: hammam and a long lunch'],
    relaxation: ['Slow morning, hammam and a rooftop lunch', 'Garden or beach afternoon at your own pace', 'Cooking class with a local family'],
    coastal: ['Beach morning and fresh fish at the port', 'Surf or bodyboard lesson for beginners', 'Sunset walk on the corniche'],
    culinary: ['Market visit and cooking class', 'Street-food walk where locals queue', 'Mint tea and pastry tasting in the medina'],
    family: ['Easy morning: park, gardens or the beach', 'Cooking class for all ages', 'Afternoon rest and an evening stroll'],
    family_visit: ['Time with family: no plans', 'Family lunch, then the souk for gifts', 'Free day with relatives'],
    spiritual: ['Friday prayer and a quiet afternoon', 'Visit to a local zaouia (open to Muslims)', 'Rest and reading in a riad courtyard'],
    default: ['Artisan workshop visit (pottery, leather or weaving)', 'Hammam and a slow morning in the medina', 'Cooking class with a local family'],
  },
  title: (days, cities) => `${days} days in Morocco: ${cities.join(', ')}`,
  summary: ({ style, travellers, purpose, stops }) => {
    const who = travellers === 'family' ? ' for a family' : travellers === 'solo' ? ' for a solo traveller' : travellers === 'couple' ? ' for two' : travellers === 'friends' ? ' for friends' : '';
    const why = purpose === 'family_visit' ? ', with free days for family visits' : purpose === 'spiritual' ? ', with places of devotion and pilgrimage' : '';
    const article = /^[aeiou]/i.test(style) ? 'An' : 'A';
    return `${article} ${style} route${who} through ${stops} destination${stops > 1 ? 's' : ''}${why}, ordered to keep driving short. Built from our Morocco guide.`;
  },
  leftOut: (days, names) => `${days} day${days > 1 ? 's are' : ' is'} not enough for every stop: ${names.join(', ')} left out. Add days to include ${names.length > 1 ? 'them' : 'it'}.`,
  longLeg: (km) => `One leg is about ${km} km by road: book a domestic flight or add a day.`,
  lotOfDriving: (km, days) => `About ${km} km by road in ${days} days: a lot of driving; consider fewer stops.`,
  advice: [
    'Dress modestly in medinas and religious sites; cover shoulders and knees.',
    'Greet with "Salam alaikum"; use your right hand to eat and to pass things.',
    'Ask before photographing people, and agree taxi fares before you set off.',
    'Most mosques are closed to non-Muslims; the Hassan II Mosque in Casablanca offers tours.',
  ],
  family: 'With children: keep road legs short, plan a midday rest, and ask riads about family rooms and stairs.',
  solo: 'Travelling solo: share your route with someone at home and use licensed guides in big medinas.',
  familyVisit: 'Summer and holidays are the busiest times at ports, borders and airports: book ferries and flights early.',
  spiritual: 'Check prayer times each day; Friday midday prayer is the busiest moment at mosques and shrines.',
  backpacker: 'On a tight budget: medina riads and hostels, set menus at local cafés, and CTM buses between cities.',
  summer: 'In summer, carry water and plan inland visits early in the day.',
  winter: 'In winter, pack warm layers: nights are cold in the mountains and the desert.',
};

const FR_STYLE: Record<string, string> = {
  adventure: ' d’aventure', relaxation: ' de détente', culture: ' culturel', business: ' d’affaires',
  history: ' historique', art: ' artistique', coastal: ' côtier', culinary: ' gourmand',
};
const frDays = (n: number) => `${n} jour${n > 1 ? 's' : ''}`;

const fr: GuideText = {
  withinCity: 'Dans la ville',
  dayTrip: (city, km) => `Excursion à la journée : ${city} (${km} km)`,
  dayTripCommute: 'Excursion en grand taxi ou avec un chauffeur',
  flightLeg: (from, km) => `Long trajet depuis ${from} (environ ${km} km par la route) : un vol intérieur est généralement plus rapide`,
  trainLeg: (from, km) => `Depuis ${from} en train ONCF (environ ${km} km)`,
  roadLeg: (from, km) => `Depuis ${from}, environ ${km} km par la route : bus CTM ou Supratours, grand taxi ou chauffeur`,
  hot: 'Très chaud en été : visitez tôt le matin et en fin d’après-midi, reposez-vous à midi.',
  snow: 'Neige et gel en hiver : les sommets demandent des crampons et un guide de montagne agréé.',
  medWinter: 'La Méditerranée est froide en hiver : balades et fruits de mer plutôt que baignade.',
  slow: {
    adventure: ['Marche au lever du soleil dans les collines avec un guide local', 'Balade à vélo ou en quad aux alentours (réservez auprès d’un opérateur agréé)', 'Journée de repos : hammam et long déjeuner'],
    relaxation: ['Matinée tranquille, hammam et déjeuner en terrasse', 'Après-midi au jardin ou à la plage, à votre rythme', 'Cours de cuisine dans une famille locale'],
    coastal: ['Matinée à la plage et poisson frais au port', 'Cours de surf ou de bodyboard pour débutants', 'Promenade au coucher du soleil sur la corniche'],
    culinary: ['Visite du marché et cours de cuisine', 'Balade street-food là où les habitants font la queue', 'Dégustation de thé à la menthe et de pâtisseries dans la médina'],
    family: ['Matinée tranquille : parc, jardins ou plage', 'Cours de cuisine pour petits et grands', 'Repos l’après-midi et promenade en soirée'],
    family_visit: ['Temps en famille : aucun programme', 'Déjeuner en famille, puis le souk pour les cadeaux', 'Journée libre avec vos proches'],
    spiritual: ['Prière du vendredi et après-midi au calme', 'Visite d’une zaouïa locale (ouverte aux musulmans)', 'Repos et lecture dans le patio d’un riad'],
    default: ['Visite d’un atelier d’artisan (poterie, cuir ou tissage)', 'Hammam et matinée tranquille dans la médina', 'Cours de cuisine dans une famille locale'],
  },
  title: (days, cities) => `${frDays(days)} au Maroc : ${cities.join(', ')}`,
  summary: ({ style, travellers, purpose, stops }) => {
    const who = travellers === 'family' ? ' en famille' : travellers === 'solo' ? ' en solo' : travellers === 'couple' ? ' à deux' : travellers === 'friends' ? ' entre amis' : '';
    const why = purpose === 'family_visit' ? ', avec des journées libres pour les visites en famille' : purpose === 'spiritual' ? ', avec des lieux de dévotion et de pèlerinage' : '';
    return `Un circuit${FR_STYLE[style] ?? ''}${who} à travers ${stops} destination${stops > 1 ? 's' : ''}${why}, dans un ordre qui limite la route. Conçu à partir de notre guide du Maroc.`;
  },
  leftOut: (days, names) => `${frDays(days)} ne ${days > 1 ? 'suffisent' : 'suffit'} pas pour toutes les étapes : ${names.join(', ')} ${names.length > 1 ? 'restent' : 'reste'} de côté. Ajoutez des jours pour ${names.length > 1 ? 'les inclure' : 'l’inclure'}.`,
  longLeg: (km) => `Une étape fait environ ${km} km par la route : réservez un vol intérieur ou ajoutez un jour.`,
  lotOfDriving: (km, days) => `Environ ${km} km de route en ${frDays(days)} : c’est beaucoup de conduite ; envisagez moins d’étapes.`,
  advice: [
    'Habillez-vous sobrement dans les médinas et les lieux de culte ; couvrez épaules et genoux.',
    'Saluez d’un « Salam alaikum » ; utilisez la main droite pour manger et pour tendre un objet.',
    'Demandez avant de photographier quelqu’un, et fixez le prix du taxi avant de partir.',
    'La plupart des mosquées sont fermées aux non-musulmans ; la mosquée Hassan II à Casablanca propose des visites.',
  ],
  family: 'Avec des enfants : gardez des trajets courts, prévoyez une pause à midi et demandez aux riads s’ils ont des chambres familiales et des escaliers.',
  solo: 'En solo : partagez votre itinéraire avec un proche et faites appel à des guides agréés dans les grandes médinas.',
  familyVisit: 'L’été et les vacances sont les périodes les plus chargées dans les ports, aux frontières et dans les aéroports : réservez tôt ferries et vols.',
  spiritual: 'Vérifiez chaque jour les horaires de prière ; la prière du vendredi à midi est le moment le plus fréquenté dans les mosquées et les sanctuaires.',
  backpacker: 'Petit budget : riads de médina et auberges, menus du jour dans les cafés locaux et bus CTM entre les villes.',
  summer: 'En été, emportez de l’eau et visitez l’intérieur du pays tôt dans la journée.',
  winter: 'En hiver, prévoyez des vêtements chauds : les nuits sont froides en montagne et dans le désert.',
};

const ES_STYLE: Record<string, string> = {
  adventure: ' de aventura', relaxation: ' de descanso', culture: ' cultural', business: ' de negocios',
  history: ' histórica', art: ' artística', coastal: ' costera', culinary: ' gastronómica',
};
const esDays = (n: number) => `${n} día${n > 1 ? 's' : ''}`;

const es: GuideText = {
  withinCity: 'Dentro de la ciudad',
  dayTrip: (city, km) => `Excursión de un día a ${city} (${km} km)`,
  dayTripCommute: 'Excursión en grand taxi o con conductor',
  flightLeg: (from, km) => `Traslado largo desde ${from} (unos ${km} km por carretera): un vuelo nacional suele ser más rápido`,
  trainLeg: (from, km) => `Desde ${from} en tren de la ONCF (unos ${km} km)`,
  roadLeg: (from, km) => `Desde ${from}, unos ${km} km por carretera: autobús CTM o Supratours, grand taxi o conductor`,
  hot: 'Mucho calor en verano: visita a primera hora de la mañana y al final de la tarde, y descansa a mediodía.',
  snow: 'Nieve y heladas en invierno: las cumbres requieren crampones y un guía de montaña titulado.',
  medWinter: 'El Mediterráneo está frío en invierno: mejor paseos y marisco que baño.',
  slow: {
    adventure: ['Paseo al amanecer por las colinas con un guía local', 'Ruta en bici o en quad por los alrededores (reserva con un operador autorizado)', 'Día de descanso: hammam y una comida larga'],
    relaxation: ['Mañana tranquila, hammam y comida en una azotea', 'Tarde de jardín o de playa a tu ritmo', 'Clase de cocina con una familia local'],
    coastal: ['Mañana de playa y pescado fresco en el puerto', 'Clase de surf o bodyboard para principiantes', 'Paseo al atardecer por el paseo marítimo'],
    culinary: ['Visita al mercado y clase de cocina', 'Ruta de comida callejera donde hace cola la gente del lugar', 'Degustación de té a la menta y dulces en la medina'],
    family: ['Mañana tranquila: parque, jardines o playa', 'Clase de cocina para todas las edades', 'Descanso por la tarde y paseo al anochecer'],
    family_visit: ['Tiempo con la familia: sin planes', 'Comida familiar y luego el zoco para los regalos', 'Día libre con los familiares'],
    spiritual: ['Oración del viernes y una tarde tranquila', 'Visita a una zagüía local (abierta a musulmanes)', 'Descanso y lectura en el patio de un riad'],
    default: ['Visita a un taller artesano (cerámica, cuero o tejido)', 'Hammam y mañana tranquila en la medina', 'Clase de cocina con una familia local'],
  },
  title: (days, cities) => `${esDays(days)} en Marruecos: ${cities.join(', ')}`,
  summary: ({ style, travellers, purpose, stops }) => {
    const who = travellers === 'family' ? ' en familia' : travellers === 'solo' ? ' para viajar en solitario' : travellers === 'couple' ? ' para dos' : travellers === 'friends' ? ' entre amigos' : '';
    const why = purpose === 'family_visit' ? ', con días libres para visitar a la familia' : purpose === 'spiritual' ? ', con lugares de devoción y peregrinación' : '';
    return `Una ruta${ES_STYLE[style] ?? ''}${who} por ${stops} destino${stops > 1 ? 's' : ''}${why}, ordenada para conducir lo menos posible. Creada a partir de nuestra guía de Marruecos.`;
  },
  leftOut: (days, names) => `${esDays(days)} no ${days > 1 ? 'bastan' : 'basta'} para todas las paradas: ${names.join(', ')} ${names.length > 1 ? 'quedan' : 'queda'} fuera. Añade días para ${names.length > 1 ? 'incluirlas' : 'incluirla'}.`,
  longLeg: (km) => `Un tramo tiene unos ${km} km por carretera: reserva un vuelo nacional o añade un día.`,
  lotOfDriving: (km, days) => `Unos ${km} km por carretera en ${esDays(days)}: mucha conducción; plantéate menos paradas.`,
  advice: [
    'Vístete con discreción en las medinas y los lugares religiosos; cubre hombros y rodillas.',
    'Saluda con «Salam alaikum»; usa la mano derecha para comer y para pasar cosas.',
    'Pide permiso antes de fotografiar a alguien y acuerda la tarifa del taxi antes de salir.',
    'La mayoría de las mezquitas están cerradas a los no musulmanes; la mezquita Hassan II de Casablanca ofrece visitas.',
  ],
  family: 'Con niños: trayectos cortos por carretera, descanso a mediodía y pregunta en los riads por habitaciones familiares y escaleras.',
  solo: 'Si viajas solo: comparte tu ruta con alguien en casa y recurre a guías oficiales en las grandes medinas.',
  familyVisit: 'El verano y las vacaciones son las épocas de más afluencia en puertos, fronteras y aeropuertos: reserva ferris y vuelos con antelación.',
  spiritual: 'Consulta cada día los horarios de oración; la oración del viernes a mediodía es el momento de más afluencia en mezquitas y santuarios.',
  backpacker: 'Con poco presupuesto: riads de la medina y albergues, menús del día en cafés locales y autobuses CTM entre ciudades.',
  summer: 'En verano, lleva agua y visita el interior a primera hora del día.',
  winter: 'En invierno, lleva ropa de abrigo: las noches son frías en la montaña y en el desierto.',
};

const AR_STYLE: Record<string, string> = {
  adventure: ' مغامرة', relaxation: ' استرخاء', culture: ' ثقافي', business: ' أعمال',
  history: ' تاريخي', art: ' فني', coastal: ' ساحلي', culinary: ' لتذوّق المطبخ',
};
/** Arabic count agreement: 1, 2 (nominative or genitive), 3 to 10, 11 and more. */
const arCount = (n: number, one: string, two: string, twoGen: string, few: string, many: string, gen = false) =>
  n === 1 ? one : n === 2 ? (gen ? twoGen : two) : n <= 10 ? `${n} ${few}` : `${n} ${many}`;
const arDays = (n: number, gen = false) => arCount(n, 'يوم واحد', 'يومان', 'يومين', 'أيام', 'يومًا', gen);
const arStops = (n: number) => arCount(n, 'وجهة واحدة', 'وجهتان', 'وجهتين', 'وجهات', 'وجهة', true);
const arList = (names: string[]) => names.join('، ');

const ar: GuideText = {
  withinCity: 'داخل المدينة',
  dayTrip: (city, km) => `رحلة ليوم واحد إلى ${city} (${km} كلم)`,
  dayTripCommute: 'رحلة يومية بسيارة أجرة كبيرة أو مع سائق',
  flightLeg: (from, km) => `تنقل طويل من ${from} (نحو ${km} كلم برًا): الرحلة الجوية الداخلية أسرع عادةً`,
  trainLeg: (from, km) => `من ${from} بقطار المكتب الوطني للسكك الحديدية (نحو ${km} كلم)`,
  roadLeg: (from, km) => `من ${from}، نحو ${km} كلم برًا: حافلة ستيام أو سوبراتور، أو سيارة أجرة كبيرة، أو سائق`,
  hot: 'حرّ شديد في الصيف: زُر الأماكن في الصباح الباكر وآخر النهار، واسترح عند الظهيرة.',
  snow: 'ثلج وصقيع في الشتاء: تتطلب القمم مسامير تسلّق للأحذية ومرشدًا جبليًا معتمدًا.',
  medWinter: 'البحر الأبيض المتوسط بارد في الشتاء: النزهات والمأكولات البحرية أفضل من السباحة.',
  slow: {
    adventure: ['نزهة عند الشروق في التلال مع مرشد محلي', 'جولة بالدراجة الهوائية أو الرباعية في الضواحي (احجز لدى منظم مرخّص)', 'يوم راحة: حمّام وغداء طويل'],
    relaxation: ['صباح هادئ وحمّام وغداء على السطح', 'بعد ظهر في الحديقة أو على الشاطئ على راحتك', 'درس طبخ مع عائلة محلية'],
    coastal: ['صباح على الشاطئ وسمك طازج في الميناء', 'درس في ركوب الأمواج للمبتدئين', 'نزهة عند الغروب على الكورنيش'],
    culinary: ['زيارة السوق ودرس طبخ', 'جولة لتذوق أكلات الشارع حيث يصطف السكان المحليون', 'تذوق الشاي بالنعناع والحلويات في المدينة العتيقة'],
    family: ['صباح هادئ: حديقة عامة أو بساتين أو شاطئ', 'درس طبخ لكل الأعمار', 'راحة بعد الظهر ونزهة في المساء'],
    family_visit: ['وقت مع العائلة: بلا برنامج', 'غداء عائلي ثم السوق لشراء الهدايا', 'يوم حر مع الأقارب'],
    spiritual: ['صلاة الجمعة وبعد ظهر هادئ', 'زيارة زاوية محلية (مفتوحة للمسلمين)', 'راحة وقراءة في فناء رياض'],
    default: ['زيارة ورشة حرفية (فخار أو جلد أو نسيج)', 'حمّام وصباح هادئ في المدينة العتيقة', 'درس طبخ مع عائلة محلية'],
  },
  title: (days, cities) => `${arDays(days)} في المغرب: ${arList(cities)}`,
  summary: ({ style, travellers, purpose, stops }) => {
    const who = travellers === 'family' ? ' للعائلة' : travellers === 'solo' ? ' لمسافر منفرد' : travellers === 'couple' ? ' لشخصين' : travellers === 'friends' ? ' للأصدقاء' : '';
    const why = purpose === 'family_visit' ? '، مع أيام حرة لزيارة العائلة' : purpose === 'spiritual' ? '، مع أماكن للعبادة والزيارة' : '';
    return `مسار${AR_STYLE[style] ?? ''}${who} عبر ${arStops(stops)}${why}، مرتّب لتقليل القيادة. أُعدّ انطلاقًا من دليلنا عن المغرب.`;
  },
  leftOut: (days, names) => `المدة (${arDays(days)}) لا تكفي لكل المحطات: لم تُدرج ${arList(names)}. أضف أيامًا لإدراج ${names.length > 1 ? 'هذه المحطات' : 'هذه المحطة'}.`,
  longLeg: (km) => `إحدى المراحل نحو ${km} كلم برًا: احجز رحلة جوية داخلية أو أضف يومًا.`,
  lotOfDriving: (km, days) => `نحو ${km} كلم برًا في ${arDays(days, true)}: قيادة كثيرة، ففكّر في تقليل المحطات.`,
  advice: [
    'ارتدِ ملابس محتشمة في المدن العتيقة والأماكن الدينية، وغطِّ الكتفين والركبتين.',
    'سلِّم بعبارة «السلام عليكم»، واستعمل يدك اليمنى للأكل ولمناولة الأشياء.',
    'استأذن قبل تصوير الناس، واتفق على أجرة سيارة الأجرة قبل الانطلاق.',
    'معظم المساجد مغلقة أمام غير المسلمين، ويستقبل مسجد الحسن الثاني بالدار البيضاء الزوار في جولات منظمة.',
  ],
  family: 'مع الأطفال: اجعل المسافات البرية قصيرة، وخطط لاستراحة عند الظهيرة، واسأل الرياضات عن الغرف العائلية والسلالم.',
  solo: 'إن كنت مسافرًا وحدك: شارك مسارك مع شخص في بلدك، واستعن بمرشدين معتمدين في المدن العتيقة الكبرى.',
  familyVisit: 'الصيف والعطل أكثر الأوقات ازدحامًا في الموانئ والمعابر الحدودية والمطارات: احجز العبّارات والرحلات الجوية مبكرًا.',
  spiritual: 'راجع مواقيت الصلاة كل يوم، فصلاة الجمعة هي أكثر الأوقات ازدحامًا في المساجد والأضرحة.',
  backpacker: 'بميزانية محدودة: رياضات المدينة العتيقة ودور الشباب، ووجبات بسعر ثابت في المقاهي المحلية، وحافلات ستيام بين المدن.',
  summer: 'في الصيف، احمل الماء وزُر المناطق الداخلية في وقت مبكر من النهار.',
  winter: 'في الشتاء، احزم ملابس دافئة: الليالي باردة في الجبال والصحراء.',
};

export const GUIDE_TEXT: Record<Lang, GuideText> = { en, fr, es, ar };

/** The guide's sentences in `lang`; English for anything unknown. */
export const guideText = (lang: Lang | undefined): GuideText => GUIDE_TEXT[lang ?? 'en'] ?? en;
