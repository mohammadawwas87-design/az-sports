/* =====================================================================
   موسوعة AZ SPORT — قاعدة بيانات تاريخية مترابطة (Cloudflare D1)
   المصدر الأول: Wikidata (رخصة CC0 تسمح بالاستخدام التجاري) + ربط الكيانات بمعرّفات Tifo الحالية.
   كل إنجاز يُخزَّن مرة واحدة ويظهر في صفحات البطولة والموسم والنادي/المنتخب تلقائياً.
   ===================================================================== */
let sparql, wdApi, tifo, cached, json, hx, nkey, arN;
export function encInit(h) { ({ sparql, wdApi, tifo, cached, json, hx, nkey, arN } = h); }

const NOCTX = { waitUntil: () => {} };
const SITE = 'https://azsport.net';
const now = () => new Date().toISOString();

// البطولات (المرحلة الأولى ثم الثانية). qid يُتحقق منه قبل الاستخدام؛ وإن لم يطابق يُبحث بالاسم الإنجليزي الدقيق.
export const ENC_COMPS = [
  { key: 'fifa-world-cup', en: 'FIFA World Cup', ar: 'كأس العالم', qid: 'Q19317', type: 'world_nt', scope: 'العالم', org: 'FIFA', tifo: 77, pr: 1 },
  { key: 'uefa-champions-league', en: 'UEFA Champions League', ar: 'دوري أبطال أوروبا', qid: 'Q18756', type: 'continental_club', scope: 'أوروبا', org: 'UEFA', tifo: 42, pr: 1 },
  { key: 'premier-league', en: 'Premier League', ar: 'الدوري الإنجليزي الممتاز', qid: 'Q9448', type: 'league', scope: 'إنجلترا', org: 'The Football Association', tifo: 47, pr: 1 },
  { key: 'la-liga', en: 'La Liga', ar: 'الدوري الإسباني', qid: 'Q324867', type: 'league', scope: 'إسبانيا', org: 'RFEF', tifo: 87, pr: 1 },
  { key: 'serie-a', en: 'Serie A', ar: 'الدوري الإيطالي', qid: 'Q15804', type: 'league', scope: 'إيطاليا', org: 'FIGC', tifo: 55, pr: 1 },
  { key: 'bundesliga', en: 'Bundesliga', ar: 'الدوري الألماني', qid: 'Q82595', type: 'league', scope: 'ألمانيا', org: 'DFL', tifo: 54, pr: 1 },
  { key: 'ligue-1', en: 'Ligue 1', ar: 'الدوري الفرنسي', qid: 'Q13394', type: 'league', scope: 'فرنسا', org: 'LFP', tifo: 53, pr: 1 },
  { key: 'uefa-euro', en: 'UEFA European Championship', ar: 'كأس أمم أوروبا', qid: 'Q260858', type: 'continental_nt', scope: 'أوروبا', org: 'UEFA', tifo: 50, pr: 1 },
  { key: 'africa-cup-of-nations', en: 'Africa Cup of Nations', ar: 'كأس أمم أفريقيا', qid: 'Q83145', type: 'continental_nt', scope: 'أفريقيا', org: 'CAF', pr: 1 },
  { key: 'afc-asian-cup', en: 'AFC Asian Cup', ar: 'كأس آسيا', type: 'continental_nt', scope: 'آسيا', org: 'AFC', pr: 1 },
  { key: 'copa-america', en: 'Copa América', ar: 'كوبا أمريكا', type: 'continental_nt', scope: 'أمريكا الجنوبية', org: 'CONMEBOL', pr: 1 },
  { key: 'saudi-pro-league', en: 'Saudi Pro League', ar: 'الدوري السعودي للمحترفين', type: 'league', scope: 'السعودية', org: 'SAFF', tifo: 536, pr: 1 },
  { key: 'egyptian-premier-league', en: 'Egyptian Premier League', ar: 'الدوري المصري الممتاز', type: 'league', scope: 'مصر', org: 'EFA', tifo: 519, pr: 1 },
  { key: 'caf-champions-league', en: 'CAF Champions League', ar: 'دوري أبطال أفريقيا', type: 'continental_club', scope: 'أفريقيا', org: 'CAF', pr: 2 },
  { key: 'afc-champions-league', en: 'AFC Champions League', ar: 'دوري أبطال آسيا', type: 'continental_club', scope: 'آسيا', org: 'AFC', pr: 2 },
  { key: 'arab-cup', en: 'FIFA Arab Cup', ar: 'كأس العرب', type: 'regional_nt', scope: 'الوطن العربي', org: 'FIFA / UAFA', pr: 2 },
  { key: 'gulf-cup', en: 'Gulf Cup', qid: 'Q874564', ar: 'كأس الخليج العربي', type: 'regional_nt', scope: 'الخليج العربي', org: 'AGCFF', pr: 2 },
  { key: 'uefa-europa-league', en: 'UEFA Europa League', ar: 'الدوري الأوروبي', type: 'continental_club', scope: 'أوروبا', org: 'UEFA', tifo: 73, pr: 2 },
  { key: 'fa-cup', en: 'FA Cup', ar: 'كأس الاتحاد الإنجليزي', type: 'cup', scope: 'إنجلترا', org: 'The Football Association', pr: 2 },
  { key: 'copa-del-rey', en: 'Copa del Rey', ar: 'كأس ملك إسبانيا', type: 'cup', scope: 'إسبانيا', org: 'RFEF', pr: 2 },
  { key: 'coppa-italia', en: 'Coppa Italia', ar: 'كأس إيطاليا', qid: 'Q169918', type: 'cup', scope: 'إيطاليا', org: 'FIGC', pr: 2 },
  { key: 'dfb-pokal', en: 'DFB-Pokal', ar: 'كأس ألمانيا', type: 'cup', scope: 'ألمانيا', org: 'DFB', pr: 2 },
  { key: 'coupe-de-france', en: 'Coupe de France', ar: 'كأس فرنسا', qid: 'Q212412', type: 'cup', scope: 'فرنسا', org: 'FFF', pr: 2 },
  { key: 'king-cup-saudi', en: "King's Cup", ar: 'كأس خادم الحرمين الشريفين', type: 'cup', scope: 'السعودية', org: 'SAFF', pr: 2, hint: 'Saudi', qid: 'Q1187210' },
  { key: 'fifa-club-world-cup', en: 'FIFA Club World Cup', ar: 'كأس العالم للأندية', type: 'world_club', scope: 'العالم', org: 'FIFA', pr: 2 },
  // توسعة ديسمبر 2026: لكل دولة دوريها وكأسها (والسوبر حيث يتوفر) — معرّفات Wikidata محددة يدوياً بعد التحقق من أنها لكرة القدم
  { key: 'supercopa-de-espana', en: 'Supercopa de España', ar: 'كأس السوبر الإسباني', qid: 'Q485997', type: 'cup', scope: 'إسبانيا', org: 'RFEF', pr: 3 },
  { key: 'eredivisie', en: 'Eredivisie', ar: 'الدوري الهولندي الممتاز', qid: 'Q167541', type: 'league', scope: 'هولندا', org: 'KNVB', pr: 3 },
  { key: 'knvb-cup', en: 'KNVB Cup', ar: 'كأس هولندا', qid: 'Q216858', type: 'cup', scope: 'هولندا', org: 'KNVB', pr: 3 },
  { key: 'primeira-liga', en: 'Primeira Liga', ar: 'الدوري البرتغالي الممتاز', qid: 'Q182994', type: 'league', scope: 'البرتغال', org: 'Liga Portugal', pr: 3 },
  { key: 'taca-de-portugal', en: 'Taça de Portugal', ar: 'كأس البرتغال', qid: 'Q29224', type: 'cup', scope: 'البرتغال', org: 'FPF', pr: 3 },
  { key: 'egypt-cup', en: 'Egypt Cup', ar: 'كأس مصر', qid: 'Q2084827', type: 'cup', scope: 'مصر', org: 'EFA', pr: 3 },
  { key: 'botola-pro', en: 'Botola Pro', ar: 'الدوري المغربي الاحترافي', qid: 'Q570246', type: 'league', scope: 'المغرب', org: 'FRMF', tifo: 530, pr: 3 },
  { key: 'moroccan-throne-cup', en: 'Moroccan Throne Cup', ar: 'كأس العرش المغربي', qid: 'Q611522', type: 'cup', scope: 'المغرب', org: 'FRMF', pr: 3 },
  { key: 'algerian-ligue-1', en: 'Algerian Ligue Professionnelle 1', ar: 'الدوري الجزائري المحترف الأول', qid: 'Q647746', type: 'league', scope: 'الجزائر', org: 'FAF', tifo: 516, pr: 3 },
  { key: 'algerian-cup', en: 'Algerian Cup', ar: 'كأس الجزائر', qid: 'Q2021582', type: 'cup', scope: 'الجزائر', org: 'FAF', pr: 3 },
  { key: 'tunisian-ligue-1', en: 'Tunisian Ligue Professionnelle 1', ar: 'الرابطة التونسية المحترفة الأولى', qid: 'Q794235', type: 'league', scope: 'تونس', org: 'FTF', pr: 3 },
  { key: 'tunisian-cup', en: 'Tunisian Cup', ar: 'كأس تونس', qid: 'Q783144', type: 'cup', scope: 'تونس', org: 'FTF', pr: 3 },
  { key: 'uae-pro-league', en: 'UAE Pro League', ar: 'دوري المحترفين الإماراتي', qid: 'Q5334350', type: 'league', scope: 'الإمارات', org: 'UAEFA', tifo: 538, pr: 3 },
  { key: 'uae-presidents-cup', en: "UAE President's Cup", ar: 'كأس رئيس الدولة الإماراتي', qid: 'Q2309854', type: 'cup', scope: 'الإمارات', org: 'UAEFA', pr: 3 },
  { key: 'qatar-stars-league', en: 'Qatar Stars League', ar: 'دوري نجوم قطر', qid: 'Q60681', type: 'league', scope: 'قطر', org: 'QFA', pr: 3 },
  { key: 'emir-cup-qatar', en: 'Emir Cup', ar: 'كأس أمير قطر', qid: 'Q731753', type: 'cup', scope: 'قطر', org: 'QFA', pr: 3 },
  { key: 'jordan-premier-league', en: 'Jordan Premier League', ar: 'الدوري الأردني للمحترفين', qid: 'Q247767', type: 'league', scope: 'الأردن', org: 'JFA', pr: 3 },
  { key: 'jordan-fa-cup', en: 'Jordan FA Cup', ar: 'كأس الأردن', qid: 'Q3000048', type: 'cup', scope: 'الأردن', org: 'JFA', pr: 3 },
  { key: 'iraq-stars-league', en: 'Iraq Stars League', ar: 'دوري نجوم العراق', qid: 'Q248512', type: 'league', scope: 'العراق', org: 'IFA', tifo: 524, pr: 3 },
  { key: 'iraq-fa-cup', en: 'Iraq FA Cup', ar: 'كأس العراق', qid: 'Q2602486', type: 'cup', scope: 'العراق', org: 'IFA', pr: 3 },
  { key: 'kuwaiti-premier-league', en: 'Kuwaiti Premier League', ar: 'الدوري الكويتي الممتاز', qid: 'Q168018', type: 'league', scope: 'الكويت', org: 'KFA', pr: 4 },
  { key: 'kuwait-emir-cup', en: 'Kuwait Emir Cup', ar: 'كأس أمير الكويت', qid: 'Q2635194', type: 'cup', scope: 'الكويت', org: 'KFA', pr: 4 },
  { key: 'oman-professional-league', en: 'Oman Professional League', ar: 'دوري عمانتل العُماني', qid: 'Q247829', type: 'league', scope: 'عُمان', org: 'OFA', pr: 4 },
  { key: 'sultan-qaboos-cup', en: 'Sultan Qaboos Cup', ar: 'كأس جلالة السلطان', qid: 'Q1848915', type: 'cup', scope: 'عُمان', org: 'OFA', pr: 4 },
  { key: 'bahraini-premier-league', en: 'Bahraini Premier League', ar: 'دوري ناصر بن حمد البحريني الممتاز', qid: 'Q115821', type: 'league', scope: 'البحرين', org: 'BFA', pr: 4 },
  { key: 'bahraini-kings-cup', en: "Bahraini King's Cup", ar: 'كأس ملك البحرين', qid: 'Q2999818', type: 'cup', scope: 'البحرين', org: 'BFA', pr: 4 },
  { key: 'syrian-premier-league', en: 'Syrian Premier League', ar: 'الدوري السوري الممتاز', qid: 'Q248960', type: 'league', scope: 'سوريا', org: 'SFA', pr: 4 },
  { key: 'syrian-cup', en: 'Syrian Cup', ar: 'كأس سوريا', qid: 'Q426750', type: 'cup', scope: 'سوريا', org: 'SFA', pr: 4 },
  { key: 'lebanese-premier-league', en: 'Lebanese Premier League', ar: 'الدوري اللبناني الممتاز', qid: 'Q1189038', type: 'league', scope: 'لبنان', org: 'LFA', pr: 4 },
  { key: 'lebanese-fa-cup', en: 'Lebanese FA Cup', ar: 'كأس لبنان', qid: 'Q3000463', type: 'cup', scope: 'لبنان', org: 'LFA', pr: 4 },
  { key: 'libyan-premier-league', en: 'Libyan Premier League', ar: 'الدوري الليبي الممتاز', qid: 'Q938286', type: 'league', scope: 'ليبيا', org: 'LFF', pr: 4 },
  { key: 'super-lig', en: 'Süper Lig', ar: 'الدوري التركي الممتاز', qid: 'Q485568', type: 'league', scope: 'تركيا', org: 'TFF', pr: 4 },
  { key: 'turkish-cup', en: 'Turkish Cup', ar: 'كأس تركيا', qid: 'Q752145', type: 'cup', scope: 'تركيا', org: 'TFF', pr: 4 },
  { key: 'belgian-pro-league', en: 'Belgian Pro League', ar: 'الدوري البلجيكي الممتاز', qid: 'Q216022', type: 'league', scope: 'بلجيكا', org: 'RBFA', pr: 4 },
  { key: 'belgian-cup', en: 'Belgian Cup', ar: 'كأس بلجيكا', qid: 'Q736856', type: 'cup', scope: 'بلجيكا', org: 'RBFA', pr: 4 },
  { key: 'scottish-premiership', en: 'Scottish Premiership', ar: 'الدوري الاسكتلندي الممتاز', qid: 'Q14377162', type: 'league', scope: 'اسكتلندا', org: 'SPFL', pr: 4 },
  { key: 'scottish-cup', en: 'Scottish Cup', ar: 'كأس اسكتلندا', qid: 'Q308822', type: 'cup', scope: 'اسكتلندا', org: 'SFA', pr: 4 },
  { key: 'saudi-super-cup', en: 'Saudi Super Cup', ar: 'كأس السوبر السعودي', qid: 'Q15711856', type: 'cup', scope: 'السعودية', org: 'SAFF', pr: 4 },
  { key: 'supercoppa-italiana', en: 'Supercoppa Italiana', ar: 'كأس السوبر الإيطالي', qid: 'Q19618', type: 'cup', scope: 'إيطاليا', org: 'Lega Serie A', pr: 4 },
  { key: 'dfl-supercup', en: 'DFL-Supercup', ar: 'كأس السوبر الألماني', qid: 'Q156973', type: 'cup', scope: 'ألمانيا', org: 'DFL', pr: 4 },
  { key: 'trophee-des-champions', en: 'Trophée des Champions', ar: 'كأس السوبر الفرنسي', qid: 'Q653544', type: 'cup', scope: 'فرنسا', org: 'LFP', pr: 4 },
  { key: 'fa-community-shield', en: 'FA Community Shield', ar: 'درع المجتمع الإنجليزي', qid: 'Q189188', type: 'cup', scope: 'إنجلترا', org: 'The Football Association', pr: 4 },
  { key: 'copa-libertadores', en: 'Copa Libertadores', ar: 'كأس ليبرتادوريس', qid: 'Q184795', type: 'continental_club', scope: 'أمريكا الجنوبية', org: 'CONMEBOL', pr: 3 },
  { key: 'brasileirao', en: 'Campeonato Brasileiro Série A', ar: 'الدوري البرازيلي', qid: 'Q206813', type: 'league', scope: 'البرازيل', org: 'CBF', pr: 4 },
  { key: 'copa-do-brasil', en: 'Copa do Brasil', ar: 'كأس البرازيل', qid: 'Q843989', type: 'cup', scope: 'البرازيل', org: 'CBF', pr: 4 },
  { key: 'argentine-primera', en: 'Argentine Primera División', ar: 'الدوري الأرجنتيني', qid: 'Q223170', type: 'league', scope: 'الأرجنتين', org: 'AFA', pr: 4 },
  { key: 'copa-argentina', en: 'Copa Argentina', ar: 'كأس الأرجنتين', qid: 'Q531635', type: 'cup', scope: 'الأرجنتين', org: 'AFA', pr: 4 },
  { key: 'mls', en: 'Major League Soccer', ar: 'الدوري الأمريكي', qid: 'Q18543', type: 'league', scope: 'الولايات المتحدة وكندا', org: 'MLS', pr: 4 },
  { key: 'us-open-cup', en: 'U.S. Open Cup', ar: 'كأس الولايات المتحدة المفتوحة', qid: 'Q27192', type: 'cup', scope: 'الولايات المتحدة', org: 'USSF', pr: 5 },
  { key: 'liga-mx', en: 'Liga MX', ar: 'الدوري المكسيكي', qid: 'Q764690', type: 'league', scope: 'المكسيك', org: 'FMF', pr: 5 },
  { key: 'super-league-greece', en: 'Super League Greece', ar: 'الدوري اليوناني الممتاز', qid: 'Q235114', type: 'league', scope: 'اليونان', org: 'HFF', pr: 5 },
  { key: 'greek-cup', en: 'Greek Football Cup', ar: 'كأس اليونان', qid: 'Q1122820', type: 'cup', scope: 'اليونان', org: 'HFF', pr: 5 },
  { key: 'russian-premier-league', en: 'Russian Premier League', ar: 'الدوري الروسي الممتاز', qid: 'Q182165', type: 'league', scope: 'روسيا', org: 'RFU', pr: 5 },
  { key: 'russian-cup', en: 'Russian Cup', ar: 'كأس روسيا', qid: 'Q326160', type: 'cup', scope: 'روسيا', org: 'RFU', pr: 5 },
  { key: 'ukrainian-premier-league', en: 'Ukrainian Premier League', ar: 'الدوري الأوكراني الممتاز', qid: 'Q206073', type: 'league', scope: 'أوكرانيا', org: 'UAF', pr: 5 },
  { key: 'ukrainian-cup', en: 'Ukrainian Cup', ar: 'كأس أوكرانيا', qid: 'Q952396', type: 'cup', scope: 'أوكرانيا', org: 'UAF', pr: 5 },
  // التوسعة الكبرى (قرار المالك 16 ديسمبر 2026): 114 بطولة — كل المعرّفات تحقق منها استعلام Wikidata (اسم إنجليزي مطابق + رياضة كرة القدم + أكثر عدد نسخ)
  { key: 'uefa-conference-league', en: 'UEFA Conference League', ar: 'دوري المؤتمر الأوروبي', qid: 'Q59365764', type: 'continental_club', scope: 'أوروبا', org: 'الاتحاد الأوروبي لكرة القدم (يويفا)', pr: 5 },
  { key: 'uefa-super-cup', en: 'UEFA Super Cup', ar: 'كأس السوبر الأوروبي', qid: 'Q484028', type: 'continental_club', scope: 'أوروبا', org: 'الاتحاد الأوروبي لكرة القدم (يويفا)', pr: 5 },
  { key: 'uefa-cup-winners-cup', en: 'UEFA Cup Winners\' Cup', ar: 'كأس الكؤوس الأوروبية', qid: 'Q40241', type: 'continental_club', scope: 'أوروبا', org: 'الاتحاد الأوروبي لكرة القدم (يويفا)', pr: 6 },
  { key: 'inter-cities-fairs-cup', en: 'Inter-Cities Fairs Cup', ar: 'كأس المعارض الأوروبية', qid: 'Q245375', type: 'continental_club', scope: 'أوروبا', org: 'لجنة كأس المعارض', pr: 6 },
  { key: 'uefa-nations-league', en: 'UEFA Nations League', ar: 'دوري الأمم الأوروبية', qid: 'Q15980635', type: 'continental_nt', scope: 'أوروبا', org: 'الاتحاد الأوروبي لكرة القدم (يويفا)', pr: 6 },
  { key: 'caf-confederation-cup', en: 'CAF Confederation Cup', ar: 'كأس الكونفدرالية الأفريقية', qid: 'Q909863', type: 'continental_club', scope: 'أفريقيا', org: 'الاتحاد الأفريقي لكرة القدم', pr: 5 },
  { key: 'caf-super-cup', en: 'CAF Super Cup', ar: 'كأس السوبر الأفريقي', qid: 'Q937649', type: 'continental_club', scope: 'أفريقيا', org: 'الاتحاد الأفريقي لكرة القدم', pr: 5 },
  { key: 'african-cup-winners-cup', en: 'African Cup Winners\' Cup', ar: 'كأس الكؤوس الأفريقية', qid: 'Q384042', type: 'continental_club', scope: 'أفريقيا', org: 'الاتحاد الأفريقي لكرة القدم', pr: 5 },
  { key: 'african-nations-championship', en: 'African Nations Championship', ar: 'بطولة أمم أفريقيا للمحليين', qid: 'Q386362', type: 'continental_nt', scope: 'أفريقيا', org: 'الاتحاد الأفريقي لكرة القدم', pr: 6 },
  { key: 'afc-cup', en: 'AFC Cup', ar: 'كأس الاتحاد الآسيوي', qid: 'Q291808', type: 'continental_club', scope: 'آسيا', org: 'الاتحاد الآسيوي لكرة القدم', pr: 5 },
  { key: 'asian-cup-winners-cup', en: 'Asian Cup Winners\' Cup', ar: 'كأس الكؤوس الآسيوية', qid: 'Q312249', type: 'continental_club', scope: 'آسيا', org: 'الاتحاد الآسيوي لكرة القدم', pr: 5 },
  { key: 'arab-club-champions-cup', en: 'Arab Club Champions Cup', ar: 'كأس العرب للأندية الأبطال', qid: 'Q134145', type: 'continental_club', scope: 'الوطن العربي', org: 'الاتحاد العربي لكرة القدم', pr: 5 },
  { key: 'gcc-champions-league', en: 'GCC Champions League', ar: 'دوري أبطال الخليج للأندية', qid: 'Q1484921', type: 'continental_club', scope: 'الخليج العربي', org: 'اتحاد كأس الخليج العربي لكرة القدم', pr: 5 },
  { key: 'waff-championship', en: 'WAFF Championship', ar: 'بطولة غرب آسيا', qid: 'Q510242', type: 'regional_nt', scope: 'غرب آسيا', org: 'اتحاد غرب آسيا لكرة القدم', pr: 5 },
  { key: 'copa-sudamericana', en: 'Copa Sudamericana', ar: 'كوبا سودأمريكانا', qid: 'Q60585', type: 'continental_club', scope: 'أمريكا الجنوبية', org: 'اتحاد أمريكا الجنوبية لكرة القدم (كونميبول)', pr: 5 },
  { key: 'recopa-sudamericana', en: 'Recopa Sudamericana', ar: 'ريكوبا سودأمريكانا', qid: 'Q734296', type: 'continental_club', scope: 'أمريكا الجنوبية', org: 'اتحاد أمريكا الجنوبية لكرة القدم (كونميبول)', pr: 6 },
  { key: 'concacaf-champions-cup', en: 'CONCACAF Champions Cup', ar: 'كأس أبطال الكونكاكاف', qid: 'Q83335', type: 'continental_club', scope: 'أمريكا الشمالية والوسطى', org: 'اتحاد أمريكا الشمالية والوسطى والكاريبي (كونكاكاف)', pr: 6 },
  { key: 'concacaf-gold-cup', en: 'CONCACAF Gold Cup', ar: 'الكأس الذهبية', qid: 'Q189327', type: 'continental_nt', scope: 'أمريكا الشمالية والوسطى', org: 'اتحاد أمريكا الشمالية والوسطى والكاريبي (كونكاكاف)', pr: 6 },
  { key: 'ofc-nations-cup', en: 'OFC Nations Cup', ar: 'كأس أمم أوقيانوسيا', qid: 'Q213070', type: 'continental_nt', scope: 'أوقيانوسيا', org: 'اتحاد أوقيانوسيا لكرة القدم', pr: 6 },
  { key: 'fifa-confederations-cup', en: 'FIFA Confederations Cup', ar: 'كأس القارات', qid: 'Q171789', type: 'world_nt', scope: 'العالم', org: 'الاتحاد الدولي لكرة القدم (فيفا)', pr: 6 },
  { key: 'intercontinental-cup', en: 'Intercontinental Cup', ar: 'كأس الإنتركونتيننتال', qid: 'Q182473', type: 'world_club', scope: 'العالم', org: 'يويفا وكونميبول', pr: 6 },
  { key: 'aff-championship', en: 'ASEAN Championship', ar: 'بطولة آسيان', qid: 'Q862567', type: 'regional_nt', scope: 'جنوب شرق آسيا', org: 'اتحاد آسيان لكرة القدم', pr: 6 },
  { key: 'saff-championship', en: 'SAFF Championship', ar: 'بطولة جنوب آسيا', qid: 'Q1190880', type: 'regional_nt', scope: 'جنوب آسيا', org: 'اتحاد جنوب آسيا لكرة القدم', pr: 6 },
  { key: 'efl-championship', en: 'EFL Championship', ar: 'دوري البطولة الإنجليزية', qid: 'Q19510', type: 'league', scope: 'إنجلترا', org: 'رابطة الدوري الإنجليزي', pr: 5 },
  { key: 'efl-cup', en: 'EFL Cup', ar: 'كأس رابطة الأندية الإنجليزية', qid: 'Q11152', type: 'cup', scope: 'إنجلترا', org: 'رابطة الدوري الإنجليزي', pr: 5 },
  { key: 'segunda-division', en: 'Segunda División', ar: 'الدوري الإسباني الدرجة الثانية', qid: 'Q35615', type: 'league', scope: 'إسبانيا', org: 'رابطة الدوري الإسباني', pr: 6 },
  { key: '2-bundesliga', en: '2. Bundesliga', ar: 'الدوري الألماني الدرجة الثانية', qid: 'Q152665', type: 'league', scope: 'ألمانيا', org: 'رابطة الدوري الألماني', pr: 6 },
  { key: 'serie-b', en: 'Serie B', ar: 'الدوري الإيطالي الدرجة الثانية', qid: 'Q194052', type: 'league', scope: 'إيطاليا', org: 'رابطة دوري الدرجة الثانية الإيطالي', pr: 6 },
  { key: 'ligue-2', en: 'Ligue 2', ar: 'الدوري الفرنسي الدرجة الثانية', qid: 'Q217374', type: 'league', scope: 'فرنسا', org: 'رابطة كرة القدم المحترفة الفرنسية', pr: 6 },
  { key: 'coupe-de-la-ligue', en: 'Coupe de la Ligue', ar: 'كأس رابطة الأندية الفرنسية', qid: 'Q476539', type: 'cup', scope: 'فرنسا', org: 'رابطة كرة القدم المحترفة الفرنسية', pr: 6 },
  { key: 'eerste-divisie', en: 'Eerste Divisie', ar: 'الدوري الهولندي الدرجة الأولى', qid: 'Q610823', type: 'league', scope: 'هولندا', org: 'الاتحاد الهولندي لكرة القدم', pr: 6 },
  { key: 'liga-portugal-2', en: 'Liga Portugal 2', ar: 'الدوري البرتغالي الدرجة الثانية', qid: 'Q754488', type: 'league', scope: 'البرتغال', org: 'رابطة الدوري البرتغالي', pr: 6 },
  { key: 'taca-da-liga', en: 'Taça da Liga', ar: 'كأس رابطة الأندية البرتغالية', qid: 'Q966559', type: 'cup', scope: 'البرتغال', org: 'رابطة الدوري البرتغالي', pr: 6 },
  { key: 'supertaca-portugal', en: 'Supertaça Cândido de Oliveira', ar: 'كأس السوبر البرتغالي', qid: 'Q1127062', type: 'cup', scope: 'البرتغال', org: 'الاتحاد البرتغالي لكرة القدم', pr: 6 },
  { key: 'scottish-league-cup', en: 'Scottish League Cup', ar: 'كأس الرابطة الاسكتلندية', qid: 'Q864672', type: 'cup', scope: 'اسكتلندا', org: 'رابطة الدوري الاسكتلندي المحترف', pr: 6 },
  { key: 'turkish-super-cup', en: 'Turkish Super Cup', ar: 'كأس السوبر التركي', qid: 'Q718298', type: 'cup', scope: 'تركيا', org: 'الاتحاد التركي لكرة القدم', pr: 6 },
  { key: 'belgian-super-cup', en: 'Belgian Super Cup', ar: 'كأس السوبر البلجيكي', qid: 'Q815539', type: 'cup', scope: 'بلجيكا', org: 'الاتحاد البلجيكي لكرة القدم', pr: 6 },
  { key: 'russian-super-cup', en: 'Russian Super Cup', ar: 'كأس السوبر الروسي', qid: 'Q290424', type: 'cup', scope: 'روسيا', org: 'الاتحاد الروسي لكرة القدم', pr: 6 },
  { key: 'austrian-bundesliga', en: 'Austrian Football Bundesliga', ar: 'الدوري النمساوي', qid: 'Q219592', type: 'league', scope: 'النمسا', org: 'رابطة الدوري النمساوي', pr: 6 },
  { key: 'austrian-cup', en: 'Austrian Cup', ar: 'كأس النمسا', qid: 'Q293790', type: 'cup', scope: 'النمسا', org: 'الاتحاد النمساوي لكرة القدم', pr: 6 },
  { key: 'swiss-super-league', en: 'Swiss Super League', ar: 'الدوري السويسري الممتاز', qid: 'Q202699', type: 'league', scope: 'سويسرا', org: 'رابطة الدوري السويسري', pr: 6 },
  { key: 'swiss-cup', en: 'Swiss Cup', ar: 'كأس سويسرا', qid: 'Q658806', type: 'cup', scope: 'سويسرا', org: 'الاتحاد السويسري لكرة القدم', pr: 6 },
  { key: 'danish-superliga', en: 'Danish Superliga', ar: 'الدوري الدنماركي الممتاز', qid: 'Q204752', type: 'league', scope: 'الدنمارك', org: 'الاتحاد الدنماركي لكرة القدم', pr: 6 },
  { key: 'danish-cup', en: 'Danish Cup', ar: 'كأس الدنمارك', qid: 'Q750605', type: 'cup', scope: 'الدنمارك', org: 'الاتحاد الدنماركي لكرة القدم', pr: 6 },
  { key: 'allsvenskan', en: 'Allsvenskan', ar: 'الدوري السويدي الممتاز', qid: 'Q202243', type: 'league', scope: 'السويد', org: 'الاتحاد السويدي لكرة القدم', pr: 6 },
  { key: 'svenska-cupen', en: 'Svenska Cupen', ar: 'كأس السويد', qid: 'Q750585', type: 'cup', scope: 'السويد', org: 'الاتحاد السويدي لكرة القدم', pr: 6 },
  { key: 'eliteserien', en: 'Eliteserien', ar: 'الدوري النرويجي الممتاز', qid: 'Q201671', type: 'league', scope: 'النرويج', org: 'الاتحاد النرويجي لكرة القدم', pr: 6 },
  { key: 'norwegian-cup', en: 'Norwegian Football Cup', ar: 'كأس النرويج', qid: 'Q617335', type: 'cup', scope: 'النرويج', org: 'الاتحاد النرويجي لكرة القدم', pr: 6 },
  { key: 'veikkausliiga', en: 'Veikkausliiga', ar: 'الدوري الفنلندي الممتاز', qid: 'Q220875', type: 'league', scope: 'فنلندا', org: 'الاتحاد الفنلندي لكرة القدم', pr: 6 },
  { key: 'ekstraklasa', en: 'Ekstraklasa', ar: 'الدوري البولندي الممتاز', qid: 'Q44763', type: 'league', scope: 'بولندا', org: 'الاتحاد البولندي لكرة القدم', pr: 6 },
  { key: 'polish-cup', en: 'Polish Cup', ar: 'كأس بولندا', qid: 'Q837397', type: 'cup', scope: 'بولندا', org: 'الاتحاد البولندي لكرة القدم', pr: 6 },
  { key: 'czech-first-league', en: 'Czech First League', ar: 'الدوري التشيكي الممتاز', qid: 'Q217016', type: 'league', scope: 'التشيك', org: 'رابطة الدوري التشيكي', pr: 6 },
  { key: 'czech-cup', en: 'Czech Cup', ar: 'كأس التشيك', qid: 'Q254716', type: 'cup', scope: 'التشيك', org: 'الاتحاد التشيكي لكرة القدم', pr: 6 },
  { key: 'croatian-football-league', en: 'Croatian Football League', ar: 'الدوري الكرواتي الممتاز', qid: 'Q162604', type: 'league', scope: 'كرواتيا', org: 'الاتحاد الكرواتي لكرة القدم', pr: 6 },
  { key: 'croatian-cup', en: 'Croatian Football Cup', ar: 'كأس كرواتيا', qid: 'Q958034', type: 'cup', scope: 'كرواتيا', org: 'الاتحاد الكرواتي لكرة القدم', pr: 6 },
  { key: 'serbian-superliga', en: 'Serbian SuperLiga', ar: 'الدوري الصربي الممتاز', qid: 'Q235307', type: 'league', scope: 'صربيا', org: 'الاتحاد الصربي لكرة القدم', pr: 6 },
  { key: 'serbian-cup', en: 'Serbian Cup', ar: 'كأس صربيا', qid: 'Q973716', type: 'cup', scope: 'صربيا', org: 'الاتحاد الصربي لكرة القدم', pr: 6 },
  { key: 'liga-i', en: 'Liga I', ar: 'الدوري الروماني الممتاز', qid: 'Q237753', type: 'league', scope: 'رومانيا', org: 'الاتحاد الروماني لكرة القدم', pr: 6 },
  { key: 'cupa-romaniei', en: 'Cupa României', ar: 'كأس رومانيا', qid: 'Q1138388', type: 'cup', scope: 'رومانيا', org: 'الاتحاد الروماني لكرة القدم', pr: 6 },
  { key: 'nb-i', en: 'Nemzeti Bajnokság I', ar: 'الدوري المجري الممتاز', qid: 'Q276085', type: 'league', scope: 'المجر', org: 'الاتحاد المجري لكرة القدم', pr: 6 },
  { key: 'hungarian-cup', en: 'Magyar Kupa', ar: 'كأس المجر', qid: 'Q286524', type: 'cup', scope: 'المجر', org: 'الاتحاد المجري لكرة القدم', pr: 6 },
  { key: 'bulgarian-first-league', en: 'First Professional Football League', ar: 'الدوري البلغاري الممتاز', qid: 'Q12837728', type: 'league', scope: 'بلغاريا', org: 'الاتحاد البلغاري لكرة القدم', pr: 6 },
  { key: 'bulgarian-cup', en: 'Bulgarian Cup', ar: 'كأس بلغاريا', qid: 'Q1004054', type: 'cup', scope: 'بلغاريا', org: 'الاتحاد البلغاري لكرة القدم', pr: 6 },
  { key: 'slovak-first-league', en: 'Slovak First Football League', ar: 'الدوري السلوفاكي الممتاز', qid: 'Q238113', type: 'league', scope: 'سلوفاكيا', org: 'الاتحاد السلوفاكي لكرة القدم', pr: 6 },
  { key: 'slovenian-prvaliga', en: 'Slovenian PrvaLiga', ar: 'الدوري السلوفيني الممتاز', qid: 'Q275005', type: 'league', scope: 'سلوفينيا', org: 'الاتحاد السلوفيني لكرة القدم', pr: 6 },
  { key: 'cypriot-first-division', en: 'Cypriot First Division', ar: 'الدوري القبرصي الممتاز', qid: 'Q155965', type: 'league', scope: 'قبرص', org: 'الاتحاد القبرصي لكرة القدم', pr: 6 },
  { key: 'league-of-ireland', en: 'League of Ireland Premier Division', ar: 'الدوري الأيرلندي الممتاز', qid: 'Q312370', type: 'league', scope: 'أيرلندا', org: 'الاتحاد الأيرلندي لكرة القدم', pr: 6 },
  { key: 'nifl-premiership', en: 'NIFL Premiership', ar: 'دوري أيرلندا الشمالية الممتاز', qid: 'Q277945', type: 'league', scope: 'أيرلندا الشمالية', org: 'اتحاد أيرلندا الشمالية لكرة القدم', pr: 6 },
  { key: 'cymru-premier', en: 'Cymru Premier', ar: 'الدوري الويلزي الممتاز', qid: 'Q218555', type: 'league', scope: 'ويلز', org: 'الاتحاد الويلزي لكرة القدم', pr: 6 },
  { key: 'kazakhstan-premier-league', en: 'Kazakhstan Premier League', ar: 'الدوري الكازاخستاني الممتاز', qid: 'Q326422', type: 'league', scope: 'كازاخستان', org: 'الاتحاد الكازاخستاني لكرة القدم', pr: 6 },
  { key: 'azerbaijan-premier-league', en: 'Azerbaijan Premier League', ar: 'الدوري الأذربيجاني الممتاز', qid: 'Q326859', type: 'league', scope: 'أذربيجان', org: 'الاتحاد الأذربيجاني لكرة القدم', pr: 6 },
  { key: 'persian-gulf-pro-league', en: 'Persian Gulf Pro League', ar: 'الدوري الإيراني الممتاز', qid: 'Q194641', type: 'league', scope: 'إيران', org: 'الاتحاد الإيراني لكرة القدم', pr: 6 },
  { key: 'hazfi-cup', en: 'Hazfi Cup', ar: 'كأس إيران (هذفي)', qid: 'Q1592123', type: 'cup', scope: 'إيران', org: 'الاتحاد الإيراني لكرة القدم', pr: 6 },
  { key: 'j1-league', en: 'J1 League', ar: 'الدوري الياباني الممتاز', qid: 'Q276445', type: 'league', scope: 'اليابان', org: 'رابطة الدوري الياباني', pr: 6 },
  { key: 'emperors-cup', en: 'Emperor\'s Cup', ar: 'كأس إمبراطور اليابان', qid: 'Q609289', type: 'cup', scope: 'اليابان', org: 'الاتحاد الياباني لكرة القدم', pr: 6 },
  { key: 'j-league-cup', en: 'J.League Cup', ar: 'كأس رابطة الدوري الياباني', qid: 'Q601333', type: 'cup', scope: 'اليابان', org: 'رابطة الدوري الياباني', pr: 6 },
  { key: 'k-league-1', en: 'K League 1', ar: 'الدوري الكوري الجنوبي الممتاز', qid: 'Q2386334', type: 'league', scope: 'كوريا الجنوبية', org: 'رابطة الدوري الكوري', pr: 6 },
  { key: 'chinese-super-league', en: 'Chinese Super League', ar: 'الدوري الصيني الممتاز', qid: 'Q209318', type: 'league', scope: 'الصين', org: 'الاتحاد الصيني لكرة القدم', pr: 6 },
  { key: 'chinese-fa-cup', en: 'Chinese FA Cup', ar: 'كأس الصين', qid: 'Q1324507', type: 'cup', scope: 'الصين', org: 'الاتحاد الصيني لكرة القدم', pr: 6 },
  { key: 'a-league-men', en: 'A-League Men', ar: 'الدوري الأسترالي', qid: 'Q219586', type: 'league', scope: 'أستراليا', org: 'رابطة الدوري الأسترالي', pr: 6 },
  { key: 'indian-super-league', en: 'Indian Super League', ar: 'الدوري الهندي الممتاز', qid: 'Q16056350', type: 'league', scope: 'الهند', org: 'الاتحاد الهندي لكرة القدم', pr: 6 },
  { key: 'thai-league-1', en: 'Thai League 1', ar: 'الدوري التايلاندي الممتاز', qid: 'Q1874074', type: 'league', scope: 'تايلاند', org: 'رابطة الدوري التايلاندي', pr: 6 },
  { key: 'uzbekistan-super-league', en: 'Uzbekistan Super League', ar: 'الدوري الأوزبكي الممتاز', qid: 'Q856855', type: 'league', scope: 'أوزبكستان', org: 'الاتحاد الأوزبكي لكرة القدم', pr: 6 },
  { key: 'saudi-first-division', en: 'Saudi First Division League', ar: 'دوري يلو للدرجة الأولى السعودي', qid: 'Q2656109', type: 'league', scope: 'السعودية', org: 'الاتحاد السعودي لكرة القدم', pr: 5 },
  { key: 'saudi-crown-prince-cup', en: 'Saudi Crown Prince Cup', ar: 'كأس ولي العهد السعودي', qid: 'Q2248534', type: 'cup', scope: 'السعودية', org: 'الاتحاد السعودي لكرة القدم', pr: 5 },
  { key: 'uae-league-cup', en: 'UAE League Cup', ar: 'كأس رابطة المحترفين الإماراتية', qid: 'Q2481037', type: 'cup', scope: 'الإمارات', org: 'الاتحاد الإماراتي لكرة القدم', pr: 5 },
  { key: 'uae-super-cup', en: 'UAE Super Cup', ar: 'كأس السوبر الإماراتي', qid: 'Q1046345', type: 'cup', scope: 'الإمارات', org: 'الاتحاد الإماراتي لكرة القدم', pr: 5 },
  { key: 'qatar-cup', en: 'Qatar Cup', ar: 'كأس قطر', qid: 'Q1344267', type: 'cup', scope: 'قطر', org: 'الاتحاد القطري لكرة القدم', pr: 5 },
  { key: 'kuwait-crown-prince-cup', en: 'Kuwait Crown Prince Cup', ar: 'كأس ولي عهد الكويت', qid: 'Q639660', type: 'cup', scope: 'الكويت', org: 'الاتحاد الكويتي لكرة القدم', pr: 5 },
  { key: 'kuwait-super-cup', en: 'Kuwait Super Cup', ar: 'كأس السوبر الكويتي', qid: 'Q639649', type: 'cup', scope: 'الكويت', org: 'الاتحاد الكويتي لكرة القدم', pr: 5 },
  { key: 'egyptian-super-cup', en: 'Egyptian Super Cup', ar: 'كأس السوبر المصري', qid: 'Q254055', type: 'cup', scope: 'مصر', org: 'الاتحاد المصري لكرة القدم', pr: 5 },
  { key: 'algerian-super-cup', en: 'Algerian Super Cup', ar: 'كأس السوبر الجزائري', qid: 'Q3504396', type: 'cup', scope: 'الجزائر', org: 'الاتحاد الجزائري لكرة القدم', pr: 5 },
  { key: 'tunisian-super-cup', en: 'Tunisian Super Cup', ar: 'كأس السوبر التونسي', qid: 'Q2473908', type: 'cup', scope: 'تونس', org: 'الجامعة التونسية لكرة القدم', pr: 5 },
  { key: 'lebanese-super-cup', en: 'Lebanese Super Cup', ar: 'كأس السوبر اللبناني', qid: 'Q6510883', type: 'cup', scope: 'لبنان', org: 'الاتحاد اللبناني لكرة القدم', pr: 5 },
  { key: 'yemeni-league', en: 'Yemeni League', ar: 'الدوري اليمني', qid: 'Q247788', type: 'league', scope: 'اليمن', org: 'الاتحاد اليمني لكرة القدم', pr: 5 },
  { key: 'west-bank-premier-league', en: 'West Bank Premier League', ar: 'دوري المحترفين الفلسطيني (الضفة الغربية)', qid: 'Q1090607', type: 'league', scope: 'فلسطين', org: 'الاتحاد الفلسطيني لكرة القدم', pr: 5 },
  { key: 'nedbank-cup', en: 'Nedbank Cup', ar: 'كأس جنوب أفريقيا (نيدبانك)', qid: 'Q2163530', type: 'cup', scope: 'جنوب أفريقيا', org: 'رابطة كرة القدم المحترفة الجنوب أفريقية', pr: 6 },
  { key: 'npfl-nigeria', en: 'Nigeria Premier Football League', ar: 'الدوري النيجيري الممتاز', qid: 'Q830826', type: 'league', scope: 'نيجيريا', org: 'الاتحاد النيجيري لكرة القدم', pr: 6 },
  { key: 'ghana-premier-league', en: 'Ghana Premier League', ar: 'الدوري الغاني الممتاز', qid: 'Q794251', type: 'league', scope: 'غانا', org: 'الاتحاد الغاني لكرة القدم', pr: 6 },
  { key: 'girabola', en: 'Girabola', ar: 'الدوري الأنغولي الممتاز', qid: 'Q630141', type: 'league', scope: 'أنغولا', org: 'الاتحاد الأنغولي لكرة القدم', pr: 6 },
  { key: 'linafoot', en: 'Linafoot', ar: 'الدوري الكونغولي الديمقراطي', qid: 'Q980467', type: 'league', scope: 'الكونغو الديمقراطية', org: 'الاتحاد الكونغولي لكرة القدم', pr: 6 },
  { key: 'elite-one', en: 'Elite One', ar: 'الدوري الكاميروني الممتاز', qid: 'Q850132', type: 'league', scope: 'الكاميرون', org: 'الاتحاد الكاميروني لكرة القدم', pr: 6 },
  { key: 'senegal-premier-league', en: 'Senegal Premier League', ar: 'الدوري السنغالي الممتاز', qid: 'Q1188284', type: 'league', scope: 'السنغال', org: 'الاتحاد السنغالي لكرة القدم', pr: 6 },
  { key: 'tanzanian-premier-league', en: 'Tanzanian Premier League', ar: 'الدوري التنزاني الممتاز', qid: 'Q761626', type: 'league', scope: 'تنزانيا', org: 'الاتحاد التنزاني لكرة القدم', pr: 6 },
  { key: 'ethiopian-premier-league', en: 'Ethiopian Premier League', ar: 'الدوري الإثيوبي الممتاز', qid: 'Q220907', type: 'league', scope: 'إثيوبيا', org: 'الاتحاد الإثيوبي لكرة القدم', pr: 6 },
  { key: 'zambia-super-league', en: 'Zambia Super League', ar: 'الدوري الزامبي الممتاز', qid: 'Q145554', type: 'league', scope: 'زامبيا', org: 'الاتحاد الزامبي لكرة القدم', pr: 6 },
  { key: 'chilean-primera', en: 'Chilean Primera División', ar: 'الدوري التشيلي', qid: 'Q606832', type: 'league', scope: 'تشيلي', org: 'الاتحاد التشيلي لكرة القدم', pr: 6 },
  { key: 'copa-chile', en: 'Copa Chile', ar: 'كأس تشيلي', qid: 'Q1130037', type: 'cup', scope: 'تشيلي', org: 'الاتحاد التشيلي لكرة القدم', pr: 6 },
  { key: 'categoria-primera-a', en: 'Categoría Primera A', ar: 'الدوري الكولومبي', qid: 'Q1033349', type: 'league', scope: 'كولومبيا', org: 'رابطة الدوري الكولومبي', pr: 6 },
  { key: 'uruguayan-primera', en: 'Uruguayan Primera División', ar: 'الدوري الأوروغواياني', qid: 'Q287453', type: 'league', scope: 'الأوروغواي', org: 'الاتحاد الأوروغواياني لكرة القدم', pr: 6 },
  { key: 'paraguayan-primera', en: 'Paraguayan Primera División', ar: 'الدوري الباراغواياني', qid: 'Q954911', type: 'league', scope: 'باراغواي', org: 'الاتحاد الباراغواياني لكرة القدم', pr: 6 },
  { key: 'venezuelan-primera', en: 'Venezuelan Primera División', ar: 'الدوري الفنزويلي', qid: 'Q1033339', type: 'league', scope: 'فنزويلا', org: 'الاتحاد الفنزويلي لكرة القدم', pr: 6 },
  { key: 'brasileirao-serie-b', en: 'Campeonato Brasileiro Série B', ar: 'الدوري البرازيلي الدرجة الثانية', qid: 'Q610175', type: 'league', scope: 'البرازيل', org: 'الاتحاد البرازيلي لكرة القدم', pr: 6 },
  { key: 'canadian-premier-league', en: 'Canadian Premier League', ar: 'الدوري الكندي الممتاز', qid: 'Q25000566', type: 'league', scope: 'كندا', org: 'الاتحاد الكندي لكرة القدم', pr: 6 }
];
const TYPE_AR = { league: 'دوري محلي', cup: 'كأس محلية', continental_club: 'بطولة قارية للأندية', continental_nt: 'بطولة قارية للمنتخبات', world_nt: 'بطولة عالمية للمنتخبات', world_club: 'بطولة عالمية للأندية', regional_nt: 'بطولة إقليمية للمنتخبات' };
const KIND_AR = { champion: 'البطل', runner_up: 'الوصيف', third: 'المركز الثالث', top_scorer: 'الهدّاف' };
const ST_AR = { complete: 'مكتمل وفق المصادر المتاحة', partial: 'بيانات جزئية', in_progress: 'جارٍ', conflict: 'متعارض — قيد المراجعة', unverified: 'متعذر التحقق', cancelled: 'أُلغيت هذه النسخة', revoked: 'اللقب سُحب ولم يُمنح' };
const TRUST_AR = { confirmed: 'مؤكد', reliable: 'موثوق', review: 'بحاجة إلى مراجعة', conflict: 'متعارض', unverified: 'غير موثق' };
const NT_TYPES = new Set(['Q6979593', 'Q1194951', 'Q2736']); // منتخب وطني لكرة القدم
// منتخبات تلعب باسمها لا باسم الدولة التي تتبعها في Wikidata (P17): بريطانيا الأربعة والأقاليم التابعة
const NT_OWN = { England: 'إنجلترا', Scotland: 'اسكتلندا', Wales: 'ويلز', 'Northern Ireland': 'أيرلندا الشمالية', Tahiti: 'تاهيتي', 'New Caledonia': 'كاليدونيا الجديدة', Guadeloupe: 'غوادلوب', Martinique: 'مارتينيك', 'French Guiana': 'غويانا الفرنسية', 'Réunion': 'ريونيون', Mayotte: 'مايوت', Gibraltar: 'جبل طارق', Bermuda: 'برمودا', 'Cayman Islands': 'جزر كايمان', Montserrat: 'مونتسرات', Anguilla: 'أنغويلا', 'Turks and Caicos Islands': 'جزر توركس وكايكوس', 'British Virgin Islands': 'جزر العذراء البريطانية', Aruba: 'أروبا', 'Curaçao': 'كوراساو', 'Sint Maarten': 'سينت مارتن', Bonaire: 'بونير', 'Puerto Rico': 'بورتوريكو', Guam: 'غوام', 'American Samoa': 'ساموا الأمريكية', 'Hong Kong': 'هونغ كونغ', Macau: 'ماكاو', 'Faroe Islands': 'جزر فارو', Greenland: 'غرينلاند', 'Cook Islands': 'جزر كوك' };
const CLUB_TYPES = new Set(['Q476028', 'Q103229495', 'Q15944511', 'Q847017', 'Q4498974', 'Q28140340', 'Q1478437']);
// مدن ودول وعواصم: لا تُقبل فائزاً ولو احتوى اسمها كلمة «City» (مثل «Al Kuwait» في ويكيبيديا يحوّل إلى مدينة الكويت)
const PLACE_TYPES = new Set(['Q515', 'Q5119', 'Q1549591', 'Q1637706', 'Q6256', 'Q3624078', 'Q200250', 'Q486972']);

/* ---------- المخطط (آمن: IF NOT EXISTS فقط، لا حذف) ---------- */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS data_sources (id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT, url TEXT, provides TEXT, method TEXT, license TEXT, terms TEXT, rate_limit TEXT, status TEXT DEFAULT 'active', last_fetch TEXT, last_status TEXT, notes TEXT)`,
  `CREATE TABLE IF NOT EXISTS entities (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, wd TEXT UNIQUE, name_ar TEXT, name_en TEXT, data TEXT DEFAULT '{}', status TEXT DEFAULT 'published', trust TEXT DEFAULT 'reliable', created_at TEXT, updated_at TEXT, deleted_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS ix_entities_kind ON entities(kind)`,
  `CREATE TABLE IF NOT EXISTS external_ids (entity_id INTEGER NOT NULL REFERENCES entities(id), source TEXT NOT NULL, ext_id TEXT NOT NULL, created_at TEXT, UNIQUE(source, ext_id))`,
  `CREATE INDEX IF NOT EXISTS ix_ext_entity ON external_ids(entity_id)`,
  `CREATE TABLE IF NOT EXISTS aliases (entity_id INTEGER NOT NULL REFERENCES entities(id), name TEXT NOT NULL, norm TEXT NOT NULL, lang TEXT, UNIQUE(entity_id, norm))`,
  `CREATE INDEX IF NOT EXISTS ix_alias_norm ON aliases(norm)`,
  `CREATE TABLE IF NOT EXISTS seasons (id INTEGER PRIMARY KEY AUTOINCREMENT, competition_id INTEGER NOT NULL REFERENCES entities(id), label TEXT NOT NULL, y1 INTEGER, y2 INTEGER, slug TEXT NOT NULL UNIQUE, wd TEXT UNIQUE, status TEXT, data TEXT DEFAULT '{}', sources TEXT DEFAULT '[]', checked_at TEXT, created_at TEXT, updated_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS ix_seasons_comp ON seasons(competition_id, y1)`,
  `CREATE TABLE IF NOT EXISTS achievements (id INTEGER PRIMARY KEY AUTOINCREMENT, season_id INTEGER NOT NULL REFERENCES seasons(id), competition_id INTEGER NOT NULL REFERENCES entities(id), entity_id INTEGER NOT NULL REFERENCES entities(id), kind TEXT NOT NULL, position INTEGER, value TEXT, category TEXT DEFAULT 'official', trust TEXT DEFAULT 'reliable', source TEXT NOT NULL, sources TEXT DEFAULT '[]', checked_at TEXT, created_at TEXT, UNIQUE(season_id, kind, entity_id))`,
  `CREATE INDEX IF NOT EXISTS ix_ach_entity ON achievements(entity_id, kind)`,
  `CREATE INDEX IF NOT EXISTS ix_ach_comp ON achievements(competition_id, kind)`,
  `CREATE TABLE IF NOT EXISTS import_jobs (id TEXT PRIMARY KEY, source TEXT NOT NULL, scope TEXT NOT NULL, priority INTEGER DEFAULT 5, status TEXT DEFAULT 'pending', cursor TEXT, attempts INTEGER DEFAULT 0, received INTEGER DEFAULT 0, accepted INTEGER DEFAULT 0, rejected INTEGER DEFAULT 0, review INTEGER DEFAULT 0, errors INTEGER DEFAULT 0, started_at TEXT, finished_at TEXT, next_run TEXT, last_error TEXT)`,
  `CREATE TABLE IF NOT EXISTS locks (k TEXT PRIMARY KEY, until INTEGER)`,
  `CREATE TABLE IF NOT EXISTS import_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, job_id TEXT, at TEXT, level TEXT, msg TEXT)`,
  `CREATE TABLE IF NOT EXISTS data_conflicts (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, ref TEXT, detail TEXT, status TEXT DEFAULT 'open', note TEXT, created_at TEXT, resolved_at TEXT, UNIQUE(kind, ref))`,
  `CREATE TABLE IF NOT EXISTS data_review_queue (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, ref TEXT, detail TEXT, status TEXT DEFAULT 'open', note TEXT, created_at TEXT, resolved_at TEXT, UNIQUE(kind, ref))`
];
let schemaReady = false;
export async function encSchema(env) {
  if (schemaReady || !env.DB) return !!env.DB;
  const ver = env.ARTICLES ? await env.ARTICLES.get('enc:schema') : null;
  if (ver === 'v50') { schemaReady = true; return true; }
  if (ver === 'v49') { // فحص 1 يناير 2027: دوري أبطال أفريقيا بلا نسخة 1971 (بطلها كانون ياوندي — فظهر 2 لقبين والصحيح 3)، ونسختا 2003 و2004 «متعذر التحقق» لأن عنوان إنيمبا في ويكيبيديا لم يُحلّ — نسخة 1971 مضافة في CURATED.extra وعنوان النادي الكامل، وإعادة استيراد البطولة
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='caf-champions-league'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v50'); schemaReady = true; return true; }
  if (ver === 'v48') { // فحص 31 ديسمبر: كأس إيطاليا 1940/41 ظهر بطلها «Venezia Calcio a 5» (نادي كرة صالات) والبطل فينيسيا (3-3 ثم 1-0 على روما في الإعادة) — يُعاد استيراد البطولة بالتصحيح في CURATED
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='coppa-italia'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v49'); schemaReady = true; return true; }
  if (ver === 'v47') { // فحص 31 ديسمبر: الدوري الأوروغواياني 2010/11 ظهر هدّافه «سباستيان كواتيس» (مدافع؛ جائزة في Wikidata بلا معيار) والهداف سانتياغو غارسيا (ناسيونال، 23 هدفاً) — يُعاد استيراد البطولة مع scorerDrop في CURATED
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope IN ('uruguayan-primera')`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v48'); schemaReady = true; return true; }
  if (ver === 'v46') { // تكملة v45: الاسم الإنجليزي المخزّن «Tahiti men's national football team» لم يطابق نمط «Tahiti national %» فبقي «فرنسا»
    const rows = Object.entries(NT_OWN).filter(([en]) => !['England', 'Scotland', 'Wales', 'Northern Ireland'].includes(en));
    await env.DB.batch(rows.map(([en, ar]) => env.DB.prepare(`UPDATE entities SET name_ar=? WHERE kind='national_team' AND name_en LIKE ? AND lower(name_en) NOT LIKE '%women%' AND lower(name_en) NOT LIKE '%under%' AND lower(name_en) NOT LIKE '%u-%' AND lower(name_en) NOT LIKE '%u2%' AND lower(name_en) NOT LIKE '%u1%' AND lower(name_en) NOT LIKE '%olympic%' AND lower(name_en) NOT LIKE '%youth%' AND lower(name_en) NOT LIKE '%b team%'`).bind(ar, en + ' %national %team')));
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='ofc-nations-cup'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v47'); schemaReady = true; return true; }
  if (ver === 'v45') { // فحص 28 ديسمبر: بطل أوقيانوسيا 2012 (تاهيتي) ووصيفه (كاليدونيا الجديدة) ظهرا «فرنسا» لأن المنتخب الأول كان يُسمّى باسم الدولة التابع لها (P17) — تصحيح أسماء منتخبات الأقاليم المخزّنة، وإعادة استيراد البطولة (نسخة 2024 لنيوزيلندا و2020 ملغاة في CURATED)
    const rows = Object.entries(NT_OWN).filter(([en]) => !['England', 'Scotland', 'Wales', 'Northern Ireland'].includes(en));
    await env.DB.batch(rows.map(([en, ar]) => env.DB.prepare(`UPDATE entities SET name_ar=? WHERE kind='national_team' AND (name_en=? OR name_en LIKE ?) AND lower(name_en) NOT LIKE '%women%' AND lower(name_en) NOT LIKE '%under%' AND lower(name_en) NOT LIKE '%u-%' AND lower(name_en) NOT LIKE '%u2%' AND lower(name_en) NOT LIKE '%u1%' AND lower(name_en) NOT LIKE '%olympic%' AND lower(name_en) NOT LIKE '%youth%' AND lower(name_en) NOT LIKE '%b team%'`).bind(ar, en, en + ' national %')));
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='ofc-nations-cup'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v46'); schemaReady = false; return encSchema(env); }
  if (ver === 'v44') { // فحص 27 ديسمبر: الدوري الإنجليزي 2025/26 «متعارض» والبطل أرسنال (CURATED) — يُعاد استيراد البطولة
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='premier-league'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v45'); schemaReady = true; return true; }
  if (ver === 'v43') { // فحص 26 ديسمبر: الدوري الهولندي 2024/25 و2025/26 «متعارض» والبطل إيندهوفن، و2019/20 أُلغيت (CURATED) — يُعاد استيراد البطولة
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='eredivisie'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v44'); schemaReady = true; return true; }
  if (ver === 'v42') { // فحص 24 ديسمبر: كأس أمم أوقيانوسيا 2012 ظهر بطلها «فرنسا» والبطل منتخب تاهيتي (1-0 على كاليدونيا الجديدة في النهائي بهونيارا) — يُعاد استيراد البطولة بالتصحيح في CURATED
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='ofc-nations-cup'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v43'); schemaReady = true; return true; }
  if (ver === 'v41') { // فحص 21 ديسمبر: Wikidata تنسب الدوري البرتغالي الثاني 2015/16 لبورتو، والبطل فريقه الرديف «بورتو ب» (CURATED) — يُعاد استيراد البطولة
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='liga-portugal-2'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v42'); schemaReady = true; return true; }
  if (ver === 'v40') { // فحص 21 ديسمبر: اسم منتخب إنجلترا في Wikidata «England men's national association football team» فلم يطابق تصحيح المنتخبات البريطانية (v18/v30) وبقي «المملكة المتحدة» بطلاً لكأس العالم 1966 — صُحّح التعبير ويُصحَّح الاسم المخزّن فوراً
    const NT = [['England', 'إنجلترا'], ['Scotland', 'اسكتلندا'], ['Wales', 'ويلز'], ['Northern Ireland', 'أيرلندا الشمالية']];
    await env.DB.batch(NT.map(([en, ar]) => env.DB.prepare(`UPDATE entities SET name_ar=? WHERE kind='national_team' AND name_ar='المملكة المتحدة' AND name_en LIKE ? AND lower(name_en) NOT LIKE '%women%' AND lower(name_en) NOT LIKE '%under%' AND lower(name_en) NOT LIKE '%u-%' AND lower(name_en) NOT LIKE '%u2%' AND lower(name_en) NOT LIKE '%u1%' AND lower(name_en) NOT LIKE '%olympic%' AND lower(name_en) NOT LIKE '%youth%' AND lower(name_en) NOT LIKE '%b team%' AND lower(name_en) NOT LIKE '%amateur%'`).bind(ar, en + ' %')));
    await env.ARTICLES.put('enc:schema', 'v41'); schemaReady = true; return true; }
  if (ver === 'v39') { // فحص 20 ديسمبر: ستراسبورغ (اسمه البديل «Racing») رُبط بنادي «راسينغ مونتيفيديو» في تيفو فظهر بطلاً للدوري الفرنسي الثاني بهذا الاسم — نزيل الربط والاسم ونعيد استيراد بطولاته فوراً (أُضيفت racing للأسماء العامة)
    const bad = (await env.DB.prepare(`SELECT id FROM entities WHERE kind='club' AND name_ar='راسينغ مونتيفيديو' AND COALESCE(name_en,'') NOT LIKE '%Montevideo%'`).all()).results.map(r => r.id);
    if (bad.length) { const ph = bad.map(() => '?').join(',');
      await env.DB.batch([
        env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope IN (SELECT DISTINCT json_extract(c.data,'$.key') FROM achievements a JOIN entities c ON c.id=a.competition_id WHERE a.entity_id IN (${ph}))`).bind(now(), ...bad),
        env.DB.prepare(`DELETE FROM external_ids WHERE source='tifo' AND entity_id IN (${ph})`).bind(...bad),
        env.DB.prepare(`UPDATE entities SET name_ar=NULL, data=json_remove(data,'$.tifo') WHERE id IN (${ph})`).bind(...bad)]); }
    await env.ARTICLES.put('enc:schema', 'v40'); schemaReady = true; return true; }
  if (ver === 'v38') { // الدوري الأوروغواياني: نسخة 1913 نُسبت في Wikidata لنادٍ برازيلي بلا اسم (Q10363111 «River Plate Futebol Clube») فظهر رمزه بدل الاسم، والبطل ريفر بليت الأوروغواياني (Q391014) — المرجع: صفحة River Plate F.C. بويكيبيديا (الألقاب 1908 و1910 و1913 و1914)
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope IN ('uruguayan-primera')`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v39'); schemaReady = true; return true; }
  if (ver === 'v37') { // كأس الصين: نسخة 2011 (Q1082959 المعنونة 2010/2011) نُسبت لنادي سيتيزن من هونغ كونغ والبطل تيانجين تيدا 2-1 على شاندونغ، ونسختا 2009 و2010 لم تُقاما (أُوقفت البطولة 2007–2010) — المرجع: قائمة نهائيات كأس الصين في ويكيبيديا
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope IN ('chinese-fa-cup')`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v38'); schemaReady = true; return true; }
  if (ver === 'v36') { // الدوري الأسترالي: Wikidata تنسب بطولة 2008/09 لنيوكاسل جيتس و2017/18 لسيدني (بطل الدوري المنتظم) والصحيح ملبورن فيكتوري في النهائيين — إعادة استيراد فورية بالتصحيح في CURATED
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope IN ('a-league-men')`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v37'); schemaReady = true; return true; }
  if (ver === 'v35') { // الدوري البرتغالي: 20 لقباً لبنفيكا مسجلة ككيان النادي متعدد الرياضات فظهر بورتو «الأكثر تتويجاً» — إعادة استيراد فورية بالتصحيح في CURATED
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope IN ('primeira-liga','taca-da-liga')`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v36'); schemaReady = true; return true; }
  if (ver === 'v34') { // أندية رُبطت خطأً بنادٍ اسمه «يونايتد» في تيفو عبر اسم بديل عام: نزيل الربط والاسم ونعيد استيراد بطولاتها فوراً بالمطابقة المصححة
    const bad = (await env.DB.prepare(`SELECT id FROM entities WHERE kind='club' AND name_ar IN ('يونايتد','سيتي','أتلتيك','ريال','سبورتنغ')`).all()).results.map(r => r.id);
    if (bad.length) { const ph = bad.map(() => '?').join(',');
      await env.DB.batch([
        env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope IN (SELECT DISTINCT json_extract(c.data,'$.key') FROM achievements a JOIN entities c ON c.id=a.competition_id WHERE a.entity_id IN (${ph}))`).bind(now(), ...bad),
        env.DB.prepare(`DELETE FROM external_ids WHERE source='tifo' AND entity_id IN (${ph})`).bind(...bad),
        env.DB.prepare(`UPDATE entities SET name_ar=NULL, data=json_remove(data,'$.tifo') WHERE id IN (${ph})`).bind(...bad)]); }
    await env.ARTICLES.put('enc:schema', 'v35'); schemaReady = true; return true; }
  if (ver === 'v33') { // التوسعة الكبرى 16 ديسمبر: مهام استيراد للبطولات الجديدة (114) — الموجودة لا تتغير
    const t = now();
    await env.DB.batch(ENC_COMPS.map(c => env.DB.prepare(`INSERT OR IGNORE INTO import_jobs (id,source,scope,priority,status,next_run) VALUES (?,?,?,?,?,?)`).bind('wd:' + c.key, 'wikidata', c.key, c.pr, 'pending', t)));
    await env.ARTICLES.put('enc:schema', 'v34'); schemaReady = false; return encSchema(env); }
  if (ver === 'v32') { // الدوري الإيطالي: لقبا 1926/27 (تورينو) و2004/05 (يوفنتوس) سُحبا رسمياً ولم يُمنحا لأحد، فصار يوفنتوس 37 لقباً والرسمي 36 (CURATED revoked)
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='serie-a'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v33'); schemaReady = true; return true; }
  if (ver === 'v31') { // دوري أبطال أوروبا: الصفحة ما زالت تعرض حراساً وجوائز في عمود الهدّاف (نافاس، ميندي، رودري، أردا غولر) واسماً خاماً «فكتور_سوكول_» — إصلاح v19 لم يُطبَّق لأن الاستيراد لم يكتمل، فيُعاد
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='uefa-champions-league'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v32'); schemaReady = true; return true; }
  if (ver === 'v30') { // كأس العالم: الصفحة ما زالت تعرض «المملكة المتحدة» بطلاً لـ1966 وهدّافين مختلطين بجوائز (إصلاح v18 لم يُطبَّق لأن الاستيراد لم يكتمل)، ووصيفا 2018 (كرواتيا) و2026 (الأرجنتين) ناقصان
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='fifa-world-cup'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v31'); schemaReady = true; return true; }
  if (ver === 'v29') { // كوبا أمريكا: وصيف نسخة 2024 (كولومبيا) ناقص في Wikidata (CURATED)
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='copa-america'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v30'); schemaReady = true; return true; }
  if (ver === 'v28') { // دوري أبطال أفريقيا: 8 نسخ بلا بطل ونسختا 2021/22 و2022/23 غير مربوطتين في Wikidata (CURATED)
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='caf-champions-league'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v29'); schemaReady = true; return true; }
  if (ver === 'v27') { // الدوري الكويتي 2012/13: البطل نادي الكويت لا «مدينة الكويت» — الاستيراد السابق (1 ديسمبر) سبق تصحيح WP_TITLE_FIX فيُعاد استيراد البطولة
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='kuwaiti-premier-league'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v28'); schemaReady = true; return true; }
  if (ver === 'v26') { // الدوري المصري: 15 موسماً بلا بطل في Wikidata (منها 2005/06 «متعارض») وموسما 2011/12 و2012/13 أُلغيا
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='egyptian-premier-league'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v27'); schemaReady = true; return true; }
  if (ver === 'v25') { // كأس ليبرتادوريس: أبطال 1991 (كولو كولو) و1993 (ساو باولو) و1997 (كروزيرو) و1998 (فاسكو دا غاما) خاطئة أو ناقصة في Wikidata
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='copa-libertadores'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v26'); schemaReady = true; return true; }
  if (ver === 'v24') { // كأس الخليج: النسخة 23 (بطلها عُمان) أقيمت 2017–18 لا 2016
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='gulf-cup'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v25'); schemaReady = true; return true; }
  if (ver === 'v23') { // الدوري الإنجليزي: حذف صف «2020» المكرر (عنصر Wikidata بسنة مفردة) وأهداف هاسلبانك هدّاف 2000/01 = 23 لا 18
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='premier-league'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v24'); schemaReady = true; return true; }
  if (ver === 'v22') { // كأس أمم أفريقيا: إعادة الاستيراد بالمعرّف الصحيح Q83145 (المعرّف السابق Q132387 لرسام جورجي، فصارت البطولة بلا نسخ)
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='africa-cup-of-nations'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v23'); schemaReady = true; return true; }
  if (ver === 'v21') { // كوبا أمريكا: بطل 1993 الأرجنتين لا كولومبيا، وإعادة نسخة 1983 (أوروغواي)، والهدّافون بمعيار الأهداف فقط (لا أفضل لاعب/حارس)
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='copa-america'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v22'); schemaReady = true; return true; }
  if (ver === 'v20') { // كأس أمم أفريقيا: النسخ الفعلية فقط (لا نسخة 2009)، وبطل نسخة 2025 السنغال لا «جارٍ»، والهدّافون بعدد أهداف فقط
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='africa-cup-of-nations'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v21'); schemaReady = true; return true; }
  if (ver === 'v19') { // دوري أبطال أوروبا: إعادة استيراد بفلتر الهدّافين (لا حراس/جوائز) وبلا صفوف سنة مفردة مكررة لموسم ممتد
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='uefa-champions-league'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v20'); schemaReady = true; return true; }
  if (ver === 'v18') { // كأس العالم: حذف 1942/1946، والهدّافون بمعيار الأهداف فقط، وإنجلترا بدل المملكة المتحدة
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='fifa-world-cup'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v19'); schemaReady = true; return true; }
  if (ver === 'v17') { // كأس الأردن: تصحيح عنواني الجزيرة ومنشية بني حسن في ويكيبيديا
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='jordan-fa-cup'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v18'); schemaReady = true; return true; }
  if (ver === 'v16') { // كأس الأردن: مواسم اصطناعية من جدول النهائيات لأن Wikidata لا يحوي إلا 3 مواسم
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='jordan-fa-cup'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v17'); schemaReady = false; return encSchema(env); }
  if (ver === 'v15') { // الدوري الأوكراني: المعرّف الصحيح Q206073 (36 موسماً) بدل Q4470534 الفارغ
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=0, next_run=? WHERE scope='ukrainian-premier-league'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v16'); schemaReady = false; return encSchema(env); }
  if (ver === 'v14') { // كأس العالم صار مربوطاً بنسخة 2026 بدل البطولة نفسها (Q19317): إعادة استيراد فورية تصحح المعرّف وتعيد كل النسخ
    await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=-1, next_run=? WHERE scope='fifa-world-cup'`).bind(now()).run();
    await env.ARTICLES.put('enc:schema', 'v15'); schemaReady = false; return encSchema(env); }
  if (ver === 'v13') { // دفعة ثالثة: الأمريكتان واليونان وروسيا وأوكرانيا
    const t = now();
    await env.DB.batch(ENC_COMPS.map(c => env.DB.prepare(`INSERT OR IGNORE INTO import_jobs (id,source,scope,priority,status,next_run) VALUES (?,?,?,?,?,?)`).bind('wd:' + c.key, 'wikidata', c.key, c.pr, 'pending', t)));
    await env.ARTICLES.put('enc:schema', 'v14'); schemaReady = false; return encSchema(env); }
  if (ver === 'v12') { await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=0, next_run=? WHERE scope='coppa-italia'`).bind(now()).run(); await env.ARTICLES.put('enc:schema', 'v13'); schemaReady = false; return encSchema(env); }
  if (ver === 'v11') { // دفعة دول ثانية: العراق والخليج والشام وليبيا وتركيا وبلجيكا واسكتلندا + كؤوس السوبر
    const t = now();
    await env.DB.batch(ENC_COMPS.map(c => env.DB.prepare(`INSERT OR IGNORE INTO import_jobs (id,source,scope,priority,status,next_run) VALUES (?,?,?,?,?,?)`).bind('wd:' + c.key, 'wikidata', c.key, c.pr, 'pending', t)));
    await env.ARTICLES.put('enc:schema', 'v12'); schemaReady = false; return encSchema(env); }
  if (ver === 'v10') { // توسعة الدوريات والكؤوس لكل دولة + تصحيح معرّفي كأس إيطاليا وكأس فرنسا
    const t = now();
    await env.DB.batch(ENC_COMPS.map(c => env.DB.prepare(`INSERT OR IGNORE INTO import_jobs (id,source,scope,priority,status,next_run) VALUES (?,?,?,?,?,?)`).bind('wd:' + c.key, 'wikidata', c.key, c.pr, 'pending', t))
      .concat([env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=0, next_run=? WHERE scope IN ('coppa-italia','coupe-de-france')`).bind(t)]));
    await env.ARTICLES.put('enc:schema', 'v11'); schemaReady = false; return encSchema(env); }

  if (ver === 'v9') { // أسماء منتخبات الرجال = اسم الدولة (تصحيح ربط خاطئ بأسماء أندية من تيفو)
    await env.DB.prepare(`UPDATE entities SET name_ar=json_extract(data,'$.country') WHERE kind='national_team' AND json_extract(data,'$.country') IS NOT NULL AND json_extract(data,'$.country')<>'' AND name_ar<>json_extract(data,'$.country') AND lower(COALESCE(name_en,'')) NOT LIKE '%women%' AND lower(COALESCE(name_en,'')) NOT LIKE '%under%' AND lower(COALESCE(name_en,'')) NOT LIKE '%olympic%' AND lower(COALESCE(name_en,'')) NOT LIKE '%u-2%' AND lower(COALESCE(name_en,'')) NOT LIKE '%u2%' AND lower(COALESCE(name_en,'')) NOT LIKE '%youth%' AND json_extract(data,'$.country') GLOB '*[ء-ي]*'`).run();
    await env.ARTICLES.put('enc:schema', 'v10'); schemaReady = true; return true; }
  if (ver === 'v8') { await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, next_run=? WHERE scope='arab-cup'`).bind(now()).run(); await env.ARTICLES.put('enc:schema', 'v10'); schemaReady = true; return true; }
  if (ver === 'v7' || ver === 'v6') { await encV8(env); schemaReady = true; return true; }
  if (ver === 'v5') { await env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=0, next_run=? WHERE scope='arab-cup'`).bind(now()).run(); await env.ARTICLES.put('enc:schema', 'v6'); schemaReady = true; return true; }
  if (ver === 'v4') { await encV5(env); schemaReady = true; return true; }
  if (ver === 'v1') await env.DB.prepare('ALTER TABLE achievements ADD COLUMN value TEXT').run().catch(() => null);
  if (ver === 'v1' || ver === 'v2') await env.DB.prepare('CREATE TABLE IF NOT EXISTS locks (k TEXT PRIMARY KEY, until INTEGER)').run();
  if (ver === 'v1' || ver === 'v2' || ver === 'v3') { await encV4(env); await encV5(env); schemaReady = true; return true; }
  await env.DB.batch(SCHEMA.map(s => env.DB.prepare(s)));
  const t = now();
  await env.DB.batch([
    env.DB.prepare(`INSERT OR IGNORE INTO data_sources (id,name,type,url,provides,method,license,terms,rate_limit,status) VALUES (?,?,?,?,?,?,?,?,?,?)`).bind('wikidata', 'Wikidata', 'knowledge-base', 'https://www.wikidata.org', 'البطولات، المواسم، الأبطال والوصفاء، الأندية، المنتخبات، تواريخ التأسيس، الدول', 'SPARQL + API', 'CC0 1.0', 'استخدام حر بما فيه التجاري، دون إسناد إلزامي (نذكره دائماً)', 'دفعة واحدة كل ساعة كحد أقصى', 'active'),
    env.DB.prepare(`INSERT OR IGNORE INTO data_sources (id,name,type,url,provides,method,license,terms,rate_limit,status) VALUES (?,?,?,?,?,?,?,?,?,?)`).bind('tifo', 'Tifo (مزود البيانات الحالي)', 'sports-data', 'https://tifo.elyoxe.com', 'المواسم الحالية، معرّفات الأندية والشعارات والأسماء العربية', 'ملفات JSON', 'بحسب شروط المزود مع الإسناد', 'رابط ظاهر للمصدر قرب البيانات', 'لا أسرع من مرة كل 10 ثوانٍ لكل ملف', 'active'),
    env.DB.prepare(`INSERT OR IGNORE INTO data_sources (id,name,type,url,provides,method,license,terms,rate_limit,status,notes) VALUES (?,?,?,?,?,?,?,?,?,?,?)`).bind('openfootball', 'OpenFootball', 'open-data', 'https://github.com/openfootball', 'نتائج تاريخية', 'ملفات', 'CC0 لمعظم المستودعات (يُتحقق لكل مجموعة)', '—', '—', 'planned', 'مرحلة لاحقة: نتائج المباريات التاريخية')
  ]);
  await env.DB.batch(ENC_COMPS.map(c => env.DB.prepare(`INSERT OR IGNORE INTO import_jobs (id,source,scope,priority,status,next_run) VALUES (?,?,?,?,?,?)`).bind('wd:' + c.key, 'wikidata', c.key, c.pr, 'pending', t)));
  await encV4(env); await encV5(env);
  schemaReady = true; return true;
}
// v4: ويكيبيديا مصدراً ثانياً للأبطال الناقصين + إعادة استيراد البطولات العربية الناقصة أولاً
async function encV4(env) {
  const t = now();
  await env.DB.batch([
    env.DB.prepare(`INSERT OR IGNORE INTO data_sources (id,name,type,url,provides,method,license,terms,rate_limit,status,notes) VALUES (?,?,?,?,?,?,?,?,?,?,?)`).bind('wikipedia', 'Wikipedia (English)', 'encyclopedia', 'https://en.wikipedia.org', 'بطل النسخة من صندوق معلومات صفحتها حين لا يذكره Wikidata', 'MediaWiki API', 'CC BY-SA 4.0 (نأخذ الحقيقة فقط مع رابط الصفحة)', 'إسناد برابط الصفحة', 'طلبان لكل بطولة في الدفعة', 'active', 'مصدر ثانٍ: يملأ بطلاً غير مسجل فقط ولا يغيّر بطلاً مسجلاً'),
    env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=0, next_run=? WHERE scope IN ('gulf-cup','arab-cup','egyptian-premier-league')`).bind(t)
  ]);
  if (env.ARTICLES) await env.ARTICLES.put('enc:schema', 'v4');
}

// v5: تنظيف نسخ كأس العرب غير الموجودة في القائمة الرسمية (مثل 1982) وإعادة استيرادها مع القائمة المراجعة
// v8: فصل كأس الملك السعودي عن كأس ملك إسبانيا بعد أن اختلطت نسخ البطولتين تحت كيان واحد
async function encV8(env) {
  const DB = env.DB, t = now(), E = await DB.prepare(`SELECT id FROM entities WHERE slug='copa-del-rey' AND kind='competition'`).first();
  if (E) {
    const other = await DB.prepare(`SELECT id FROM entities WHERE wd='Q483794' AND id<>?`).bind(E.id).first();
    await DB.prepare(`UPDATE entities SET ${other ? '' : "wd='Q483794', "}name_ar='كأس ملك إسبانيا', name_en='Copa del Rey', updated_at=? WHERE id=?`).bind(t, E.id).run();
    await DB.prepare(`UPDATE entities SET wd=NULL WHERE wd='Q1187210' AND id=?`).bind(E.id).run();
    await DB.prepare(`INSERT OR IGNORE INTO entities (kind,slug,wd,name_ar,name_en,data,status,trust,created_at,updated_at) VALUES ('competition','king-cup-saudi','Q1187210','كأس خادم الحرمين الشريفين','King Cup of Champions','{}','published','reliable',?,?)`).bind(t, t).run();
    const S = await DB.prepare(`SELECT id FROM entities WHERE slug='king-cup-saudi'`).first();
    if (S) {
      const ids = (await DB.prepare(`SELECT DISTINCT s.id FROM seasons s JOIN achievements a ON a.season_id=s.id JOIN entities w ON w.id=a.entity_id WHERE s.competition_id=? AND w.data LIKE '%السعودية%'`).bind(E.id).all()).results.map(r => r.id);
      for (let i = 0; i < ids.length; i += 50) { const ch = ids.slice(i, i + 50), q = ch.map(() => '?').join(',');
        await DB.batch([DB.prepare(`UPDATE seasons SET competition_id=? WHERE id IN (${q})`).bind(S.id, ...ch), DB.prepare(`UPDATE achievements SET competition_id=? WHERE season_id IN (${q})`).bind(S.id, ...ch)]); }
    }
  }
  await DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, next_run=? WHERE scope IN ('copa-del-rey','king-cup-saudi')`).bind(t).run();
  await env.ARTICLES.put('enc:schema', 'v8');
}
async function encV5(env) {
  const ed = CURATED['arab-cup'].editions.join(',');
  const cid = "(SELECT id FROM entities WHERE kind='competition' AND json_extract(data,'$.key')='arab-cup')";
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM achievements WHERE season_id IN (SELECT id FROM seasons WHERE competition_id=${cid} AND y1 NOT IN (${ed}))`),
    env.DB.prepare(`DELETE FROM seasons WHERE competition_id=${cid} AND y1 NOT IN (${ed})`),
    env.DB.prepare(`UPDATE import_jobs SET status='pending', attempts=0, priority=0, next_run=? WHERE scope='arab-cup'`).bind(now())
  ]);
  if (env.ARTICLES) await env.ARTICLES.put('enc:schema', 'v6');
}

/* ---------- أقفال في D1 بدل KV (حصة كتابات KV المجانية صغيرة) ---------- */
export async function dbLock(env, k, ttlSec) {
  if (!env.DB) return true; await encSchema(env); const n = Date.now();
  await env.DB.prepare('DELETE FROM locks WHERE k=? AND until<?').bind(k, n).run();
  const r = await env.DB.prepare('INSERT OR IGNORE INTO locks (k, until) VALUES (?, ?)').bind(k, n + ttlSec * 1000).run();
  return r.meta.changes === 1;
}
export async function dbUnlock(env, k) { if (env.DB) await env.DB.prepare('DELETE FROM locks WHERE k=?').bind(k).run(); }
/* ---------- أدوات ---------- */
const slugify = s => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
const qv = (b, k) => b[k] && b[k].value;
const qid = u => String(u || '').split('/').pop();
const claims = (e, p) => (((e && e.claims) || {})[p] || []).filter(c => c.rank !== 'deprecated' && c.mainsnak && c.mainsnak.datavalue).map(c => c.mainsnak.datavalue.value);
// القيمة الحالية لخاصية متعددة القيم (مثل الملعب): المفضلة، ثم التي بلا تاريخ انتهاء، ثم الأحدث
const curClaim = (e, p) => { const L = (((e && e.claims) || {})[p] || []).filter(c => c.rank !== 'deprecated' && c.mainsnak && c.mainsnak.datavalue);
  const c = L.find(c => c.rank === 'preferred') || L.filter(c => !(c.qualifiers && c.qualifiers.P582)).pop() || L[L.length - 1]; return c ? c.mainsnak.datavalue.value : null; };
const lab = (e, l) => (((e && e.labels) || {})[l] || {}).value || '';
async function wdGet(ids, props) {
  const out = {};
  for (let i = 0; i < ids.length; i += 50) {
    const d = await wdApi({ action: 'wbgetentities', ids: ids.slice(i, i + 50).join('|'), props: props || 'claims|labels|aliases', languages: 'ar|en' });
    Object.assign(out, d.entities || {});
  }
  return out;
}
async function log(env, job, level, msg) { await env.DB.prepare('INSERT INTO import_logs (job_id,at,level,msg) VALUES (?,?,?,?)').bind(job, now(), level, String(msg).slice(0, 400)).run(); }

// التحقق من معرّف البطولة: الاسم الإنجليزي يجب أن يطابق تماماً
async function resolveComp(c) {
  // نجمع كل العناصر التي يطابق اسمها الإنجليزي اسم البطولة، ثم نختار عنصر كرة القدم صاحب أكبر عدد نسخ مسجلة
  // (أسماء مثل «Coppa Italia» تتكرر لرياضات أخرى، فلا نكتفي بأول نتيجة)
  const ok = e => e && (nkey(lab(e, 'en')) === nkey(c.en) || ((e.aliases || {}).en || []).some(a => nkey(a.value) === nkey(c.en)));
  // عنصر محدد يدوياً يتقدم على البحث بالاسم — بعد التحقق أنه عنصر كرة قدم أو يحمل اسم البطولة (كان معرّف كأس أمم أفريقيا يشير لرسام جورجي فمُسحت نسخها)
  if (c.qid) { const q0 = (await wdGet([c.qid], 'labels|aliases|claims').catch(() => ({})))[c.qid]; if (q0 && (ok(q0) || claims(q0, 'P641').some(v => v.id === 'Q2736'))) return c.qid; }
  const ids = new Set(c.qid ? [c.qid] : []);
  for (const q of [c.en, c.en + ' football']) {
    const s2 = await wdApi({ action: 'wbsearchentities', search: q, language: 'en', uselang: 'en', type: 'item', limit: '15' }).catch(() => ({}));
    (s2.search || []).forEach(x => ids.add(x.id));
  }
  if (!ids.size) return null;
  const d = await wdGet([...ids], 'labels|aliases|claims');
  let cands = [...ids].filter(id => ok(d[id]));
  if (!cands.length) return null;
  const foot = cands.filter(id => claims(d[id], 'P641').some(v => v.id === 'Q2736'));
  if (foot.length) cands = foot.concat(cands.filter(x => !foot.includes(x) && !claims(d[x], 'P641').length));
  const rows = await sparql(`SELECT ?c (COUNT(DISTINCT ?s) AS ?n) WHERE { VALUES ?c { ${cands.slice(0, 12).map(x => 'wd:' + x).join(' ')} } { ?s wdt:P3450 ?c } UNION { ?s wdt:P179 ?c } } GROUP BY ?c`).catch(() => []);
  const n = {}; rows.forEach(r => { n[qid(qv(r, 'c'))] = +qv(r, 'n'); });
  cands.sort((x, y) => (n[y] || 0) - (n[x] || 0));
  return cands[0];
}

// بناء أوامر الإدراج/التحديث للكيان (بدون استعلامات منفصلة لكل صف)
function entityStmts(env, kind, wd, e, extra, slug) {
  const en = lab(e, 'en') || extra.name_en || wd, ar = extra.name_ar || lab(e, 'ar') || null, t = now();
  const st = [env.DB.prepare(`INSERT INTO entities (kind,slug,wd,name_ar,name_en,data,status,trust,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(wd) DO UPDATE SET name_ar=COALESCE(excluded.name_ar, entities.name_ar), name_en=excluded.name_en, data=excluded.data, updated_at=excluded.updated_at`).bind(kind, slug, wd, ar, en, JSON.stringify(extra.data || {}), 'published', 'reliable', t, t),
    env.DB.prepare('INSERT OR IGNORE INTO external_ids (entity_id,source,ext_id,created_at) SELECT id,?,?,? FROM entities WHERE wd=?').bind('wikidata', wd, t, wd)];
  const names = new Set([en, ar, ...((e && e.aliases || {}).en || []).map(a => a.value), ...((e && e.aliases || {}).ar || []).map(a => a.value)].filter(Boolean));
  for (const n of [...names].slice(0, 10)) st.push(env.DB.prepare('INSERT OR IGNORE INTO aliases (entity_id,name,norm,lang) SELECT id,?,?,? FROM entities WHERE wd=?').bind(n, normName(n), /[\u0600-\u06FF]/.test(n) ? 'ar' : 'en', wd));
  return st;
}
async function freeSlugs(env, want) {
  // want: [[wd, slug]] → يعيد slug فريداً لكل wd (يحترم الموجود في القاعدة)
  const r = await env.DB.prepare('SELECT wd, slug FROM entities WHERE slug IN (SELECT value FROM json_each(?)) OR wd IN (SELECT value FROM json_each(?))').bind(JSON.stringify(want.map(x => x[1])), JSON.stringify(want.map(x => x[0]))).all();
  const own = {}, taken = new Set(); for (const x of r.results) { taken.add(x.slug); if (x.wd) own[x.wd] = x.slug; }
  const out = {};
  for (const [wd, sl] of want) { if (own[wd]) { out[wd] = own[wd]; continue; } let s2 = sl || wd.toLowerCase(); if (taken.has(s2)) s2 = s2 + '-' + wd.toLowerCase(); taken.add(s2); out[wd] = s2; }
  return out;
}
function normName(n) { return /[؀-ۿ]/.test(n) ? arN(n).toLowerCase() : nkey(n); }

// ربط النادي/المنتخب بمعرّف Tifo الحالي (اسم إنجليزي مطابق تماماً + بلد عند التعدد)
async function tifoIndex() {
  return cached('enc-tfteams', 'v1', 86400, async () => {
    const d = await tifo('teams.json'), idx = {};
    for (const [id, t] of Object.entries(d.teams || {})) { if (!t.name || t.name === 'TBC') continue; const k = nkey(t.name); (idx[k] = idx[k] || []).push([+id, t.name_ar || '', t.cc || t.country || '']); }
    return { idx };
  }, NOCTX);
}

/* ---------- محرك الاستيراد: بطولة واحدة في كل دفعة ---------- */
/* ---------- المصدر الثاني: صناديق معلومات ويكيبيديا لصفحات النسخ نفسها (للأبطال غير المسجلين فقط) ---------- */
const FB3 = { KUW: 'Kuwait', KSA: 'Saudi Arabia', IRQ: 'Iraq', QAT: 'Qatar', UAE: 'United Arab Emirates', OMA: 'Oman', BHR: 'Bahrain', YEM: 'Yemen', EGY: 'Egypt', MAR: 'Morocco', TUN: 'Tunisia', ALG: 'Algeria', JOR: 'Jordan', SYR: 'Syria', LIB: 'Lebanon', LBN: 'Lebanon', PLE: 'Palestine', LBY: 'Libya', SUD: 'Sudan', SDN: 'Sudan', MTN: 'Mauritania', IRN: 'Iran', JPN: 'Japan', KOR: 'South Korea', AUS: 'Australia', CHN: 'China', NGA: 'Nigeria', GHA: 'Ghana', CMR: 'Cameroon', CIV: 'Ivory Coast', SEN: 'Senegal', ZAM: 'Zambia', RSA: 'South Africa' };
const FBN = new Set(Object.values(FB3));
async function wpApi(params) {
  const u = 'https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ format: 'json', formatversion: '2', ...params });
  const r = await fetch(u, { headers: { 'User-Agent': 'AZ-SPORT encyclopedia (+https://azsport.net/sources)' } });
  if (!r.ok) throw new Error('Wikipedia ' + r.status); return r.json();
}
// روابط في صناديق ويكيبيديا تحوّل إلى صفحة غير النادي: «Al Kuwait» يحوّل إلى مدينة الكويت والمقصود نادي الكويت (نص الصفحة نفسها: Kuwait SC won the league title)
const WP_TITLE_FIX = { 'Al Kuwait': 'Kuwait SC' };
export function wpChampion(content, nt) {
  const m = String(content || '').replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/g, '').replace(/<ref[\s\S]*?<\/ref>/g, '').match(/\|\s*(?:champions?|winners?)\s*=([^\n]*)/i);
  if (!m) return null; const v = m[1].split(/\|\s*[a-z_ -]+\s*=/i)[0].trim();
  const L = v.match(/\[\[([^\]|#]+)/), F = v.match(/\{\{\s*(?:fb|fbw|fb-rt|fbu|flagicon|flagcountry|flag|nft)\s*\|\s*([A-Za-z]{3})\b/i);
  let title = null;
  if (L) title = L[1].trim();
  else if (F) title = FB3[F[1].toUpperCase()] ? FB3[F[1].toUpperCase()] + ' national football team' : null;
  else if (/^\W*([A-Z]{3})\W*$/.test(v) && FB3[v.match(/([A-Z]{3})/)[1]]) title = FB3[v.match(/([A-Z]{3})/)[1]] + ' national football team';
  else { const p = v.replace(/\{\{[^}]*\}\}/g, '').replace(/'{2,3}/g, '').trim(); if (/^[A-Za-z][A-Za-z .'-]{2,40}$/.test(p) && !/^(tbd|tba|n\/a|none|cancelled|abandoned)$/i.test(p)) title = nt ? p + ' national football team' : p; }
  if (nt && title && FBN.has(title)) title += ' national football team';
  return WP_TITLE_FIX[title] || title;
}
async function wpFill(c, seasons) {
  const yr = new Date().getUTCFullYear(), nt = /_nt$/.test(c.type);
  const miss = seasons.filter(s => !s.synth && (s.y2 || s.y1) < yr && !s.winners.some(x => x.rk == null || x.rk === 1));
  if (!miss.length) return 0;
  const SL = await wdGet(miss.map(s => s.wd).slice(0, 50), 'sitelinks');
  const tt = {}; for (const s of miss) { const t = (((SL[s.wd] || {}).sitelinks || {}).enwiki || {}).title; if (t) tt[t] = s; }
  const titles = Object.keys(tt).slice(0, 50); if (!titles.length) return 0;
  const d = await wpApi({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', rvsection: '0', titles: titles.join('|') });
  const want = {};
  for (const pg of (d.query && d.query.pages) || []) {
    const s = tt[pg.title], main = (((pg.revisions || [])[0] || {}).slots || {}).main; if (!s || !main) continue;
    const title = wpChampion(main.content, nt);
    if (title) (want[title] = want[title] || []).push({ s, page: pg.title });
  }
  const wt = Object.keys(want); if (!wt.length) return 0;
  const r = await wpApi({ action: 'query', prop: 'pageprops', ppprop: 'wikibase_item', redirects: '1', titles: wt.slice(0, 50).join('|') });
  const q = r.query || {}, map = {}; (q.pages || []).forEach(p => { if (p.pageprops && p.pageprops.wikibase_item) map[p.title] = p.pageprops.wikibase_item; });
  const via = t => { let x = t; for (const n of q.normalized || []) if (n.from === x) x = n.to; for (const n of q.redirects || []) if (n.from === x) x = n.to; return x; };
  let n = 0;
  for (const [t, arr] of Object.entries(want)) { const w = map[via(t)]; if (!w) continue; for (const { s, page } of arr) { s.winners.push({ w, rk: 1, viaWiki: page }); n++; } }
  return n;
}

// قائمة مُراجعة يدوياً لأبطال نسخ بعض البطولات، من صفحة قائمة النهائيات في ويكيبيديا (مصدرها RSSSF) — تملأ البطل الناقص فقط ولا تغيّر بطلاً مسجلاً
const CURATED = {
  'eredivisie': {   // فحص 26 ديسمبر: نسختا 2024/25 و2025/26 ظهرتا «متعارض» والبطل فيهما إيندهوفن (ثالث لقب متتالٍ، اللقب 27 — حُسم 5 أبريل 2026)، ونسخة 2019/20 أُلغيت بلا بطل (قرار الاتحاد الهولندي أبريل 2020 بسبب كورونا) وكانت تظهر «متعذر التحقق»
    page: 'PSV Eindhoven',
    override: [2024, 2025],
    cancelled: [2019],
    champions: { 2024: 'PSV Eindhoven', 2025: 'PSV Eindhoven' }
  },
  'ofc-nations-cup': {   // فحص 24 ديسمبر: نسخة 2012 ظهر بطلها «فرنسا» (تاهيتي إقليم فرنسي)، والبطل منتخب تاهيتي 1-0 على كاليدونيا الجديدة في النهائي — المرجع: صفحة 2012 OFC Nations Cup بويكيبيديا
    page: '2012 OFC Nations Cup',
    override: [2012],
    cancelled: [2020],   // فحص 28 ديسمبر: نسخة 2020 أُلغيت (كورونا)، ونسخة 2024 لنيوزيلندا 3-0 على فانواتو في النهائي (بورت فيلا) وكانت «متعذر التحقق»
    champions: { 2012: 'Tahiti national football team', 2024: 'New Zealand men\'s national football team' },
    runners_up: { 2012: 'New Caledonia national football team', 2024: 'Vanuatu national football team' }
  },
  'liga-portugal-2': {   // فحص 21 ديسمبر: Wikidata تنسب نسخة 2015/16 لبورتو (الفريق الأول)، والبطل فريقه الرديف بورتو ب — المرجع: صفحتا FC Porto B و2015–16 LigaPro بويكيبيديا
    page: 'FC Porto B',
    override: [2015],
    champions: { 2015: 'FC Porto B' }
  },
  'afc-champions-league': {   // فحص 21 ديسمبر: نسخ بلا بطل في Wikidata فظهر بوهانغ «الأكثر تتويجاً» (3) والهلال 3 والصحيح 4 — المرجع: قائمة الأبطال في صفحة AFC Champions League Elite بويكيبيديا (الهلال 2019 على أوراوا، أوراوا 2022 على الهلال، العين 2023/24 على يوكوهاما)
    page: 'AFC Champions League Elite',
    champions: { 2019: 'Al Hilal SFC', 2022: 'Urawa Red Diamonds', 2023: 'Al Ain FC' },
    runners_up: { 2019: 'Urawa Red Diamonds', 2022: 'Al Hilal SFC', 2023: 'Yokohama F. Marinos' }
  },
  'chinese-fa-cup': {   // فحص 17 ديسمبر: Wikidata تنسب نسخة 2011 (Q1082959، معنونة 2010/2011) لنادي سيتيزن الهونغ كونغي، والبطل تيانجين تيدا 2-1 على شاندونغ لونينغ؛ ولم تُقم البطولة 1957–1959 و1961–1983 و1987–1989 و1993–1994 و2007–2010 — المرجع: قائمة نهائيات كأس الصين في ويكيبيديا
    page: 'Chinese FA Cup',
    years: { Q1082959: 2011 },
    editions: [1956, 1960, 1984, 1985, 1986, 1990, 1991, 1992, 1995, 1996, 1997, 1998, 1999, 2000, 2001, 2002, 2003, 2004, 2005, 2006, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026],
    override: [2011],
    champions: { 2011: 'Tianjin Jinmen Tiger F.C.' },
    runners_up: { 2011: 'Shandong Taishan F.C.' }
  },
  'uruguayan-primera': {   // فحص 19 ديسمبر: Wikidata تنسب نسخة 1913 لنادي «River Plate Futebol Clube» البرازيلي (Q10363111)، والبطل ريفر بليت الأوروغواياني (1897–1925) — المرجع: صفحة River Plate F.C. بويكيبيديا (بطل 1908 و1910 و1913 و1914)
    page: 'River Plate F.C.',
    override: [1913],
    champions: { 1913: 'River Plate F.C.' },
    scorerDrop: { Q2706067: /Coates|كواتيس/ }   // فحص 31 ديسمبر: هداف 2010/11 سانتياغو غارسيا (ناسيونال، 23) لا كواتيس — المرجع: List of Uruguayan Primera División top scorers بويكيبيديا
  },
  'a-league-men': {   // فحص 17 ديسمبر: البطل هو الفائز بالنهائي الكبير؛ Wikidata تنسب 2008/09 لنيوكاسل جيتس و2017/18 لسيدني (بطل الدوري المنتظم) — المرجع: قائمة الأبطال في aleagues.com.au (ملبورن فيكتوري 1-0 أديلايد يونايتد، و1-0 نيوكاسل جيتس)
    page: 'A-League Men Grand Final',
    override: [2008, 2017],
    champions: { 2008: 'Melbourne Victory FC', 2017: 'Melbourne Victory FC' },
    runners_up: { 2008: 'Adelaide United FC', 2017: 'Newcastle Jets FC' }
  },
  'jordan-fa-cup': {   // مواسم غير موجودة في Wikidata: تُنشأ اصطناعياً من جدول النهائيات (مصدره RSSSF)
    page: 'Jordan FA Cup', synth: true, en: 'Jordan FA Cup',
    editions: [1980, 1981, 1982, 1983, 1984, 1985, 1986, 1987, 1988, 1989, 1990, 1991, 1992, 1993, 1994, 1995, 1996, 1997, 1998, 1999, 2000, 2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2021, 2022, 2023, 2024, 2025],
    spans: { 2002: 2003, 2003: 2004, 2004: 2005, 2005: 2006, 2006: 2007, 2007: 2008, 2008: 2009, 2009: 2010, 2010: 2011, 2011: 2012, 2012: 2013, 2013: 2014, 2014: 2015, 2015: 2016, 2016: 2017, 2017: 2018, 2018: 2019, 2023: 2024, 2024: 2025, 2025: 2026 },
    champions: { 1980: "Al-Faisaly SC", 1981: "Al-Faisaly SC", 1982: "Al-Wehdat SC", 1983: "Al-Faisaly SC", 1984: "Al-Jazeera SC (Amman)", 1985: "Al-Wehdat SC", 1986: "Al-Arabi SC (Irbid)", 1987: "Al-Faisaly SC", 1988: "Al-Wehdat SC", 1989: "Al-Faisaly SC", 1990: "Al-Ramtha SC", 1991: "Al-Ramtha SC", 1992: "Al-Faisaly SC", 1993: "Al-Faisaly SC", 1994: "Al-Faisaly SC", 1995: "Al-Faisaly SC", 1996: "Al-Wehdat SC", 1997: "Al-Wehdat SC", 1998: "Al-Faisaly SC", 1999: "Al-Faisaly SC", 2000: "Al-Wehdat SC", 2001: "Al-Faisaly SC", 2002: "Al-Faisaly SC", 2003: "Al-Faisaly SC", 2004: "Al-Faisaly SC", 2005: "Shabab Al-Ordon Club", 2006: "Shabab Al-Ordon Club", 2007: "Al-Faisaly SC", 2008: "Al-Wehdat SC", 2009: "Al-Wehdat SC", 2010: "Al-Wehdat SC", 2011: "Al-Faisaly SC", 2012: "That Ras Club", 2013: "Al-Wehdat SC", 2014: "Al-Faisaly SC", 2015: "Al-Ahli SC (Amman)", 2016: "Al-Faisaly SC", 2017: "Al-Jazeera SC (Amman)", 2018: "Al-Faisaly SC", 2021: "Al-Faisaly SC", 2022: "Al-Wehdat SC", 2023: "Al-Wehdat SC", 2024: "Al-Wehdat SC", 2025: "Al-Hussein SC (Irbid)" },
    runners_up: { 1980: "Al-Baqa'a SC", 1981: "Al-Ramtha SC", 1982: "Al-Ramtha SC", 1983: "Al-Ramtha SC", 1984: "Al-Ahli SC (Amman)", 1985: "Al-Faisaly SC", 1986: "Al-Jazeera SC (Amman)", 1987: "Al-Hussein SC (Irbid)", 1988: "Al-Faisaly SC", 1989: "Al-Ramtha SC", 1990: "Al-Hussein SC (Irbid)", 1991: "Al-Wehdat SC", 1992: "Al-Wehdat SC", 1993: "Al-Ramtha SC", 1994: "Al-Ramtha SC", 1995: "Al-Ramtha SC", 1996: "Al-Ramtha SC", 1997: "Al-Ramtha SC", 1998: "Al-Wehdat SC", 1999: "Al-Wehdat SC", 2000: "Al-Faisaly SC", 2001: "Al-Hussein SC (Irbid)", 2002: "Al-Hussein SC (Irbid)", 2003: "Al-Hussein SC (Irbid)", 2004: "Shabab Al-Hussein SC", 2005: "Al-Faisaly SC", 2006: "Al-Faisaly SC", 2007: "Shabab Al-Ordon Club", 2008: "Shabab Al-Ordon Club", 2009: "Al-Arabi SC (Irbid)", 2010: "Mansheyat Bani Hasan SC", 2011: "Mansheyat Bani Hasan SC", 2012: "Al-Ramtha SC", 2013: "Al-Baqa'a SC", 2014: "That Ras Club", 2015: "Shabab Al-Ordon Club", 2016: "Al-Jazeera SC (Amman)", 2017: "Shabab Al-Ordon Club", 2018: "Al-Ramtha SC", 2021: "Al-Salt SC", 2022: "Al-Aqaba SC", 2023: "Al-Hussein SC (Irbid)", 2024: "Al-Hussein SC (Irbid)", 2025: "Al-Ramtha SC" }
  },
  'fifa-world-cup': {   // النسخ الفعلية فقط (لم تُقم نسختا 1942 و1946 بسبب الحرب العالمية الثانية)
    page: 'FIFA World Cup', editions: [1930, 1934, 1938, 1950, 1954, 1958, 1962, 1966, 1970, 1974, 1978, 1982, 1986, 1990, 1994, 1998, 2002, 2006, 2010, 2014, 2018, 2022, 2026], champions: {},
    runners_up: { 2018: 'Croatia national football team', 2026: 'Argentina national football team' }   // نهائي 2018: فرنسا 4-2 كرواتيا (موسكو)؛ نهائي 2026: إسبانيا 1-0 الأرجنتين (نيوجيرسي، 19 يوليو — FIFA وESPN)
  },
  'africa-cup-of-nations': {   // النسخ الفعلية فقط (لم تُقم نسخة 2009)؛ نهائي نسخة 2025 أقيم في الرباط 18 يناير 2026: السنغال 1-0 المغرب بعد التمديد
    page: 'List of Africa Cup of Nations finals',
    editions: [1957, 1959, 1962, 1963, 1965, 1968, 1970, 1972, 1974, 1976, 1978, 1980, 1982, 1984, 1986, 1988, 1990, 1992, 1994, 1996, 1998, 2000, 2002, 2004, 2006, 2008, 2010, 2012, 2013, 2015, 2017, 2019, 2021, 2023, 2025],
    champions: { 2025: 'Senegal national football team' },
    runners_up: { 2025: 'Morocco national football team' }
  },
  'copa-america': {   // Wikidata تنسب نسخة 1993 لكولومبيا (البطل الأرجنتين 2-1 على المكسيك في النهائي)، ونسخة 1983 بلا اسم إنجليزي صالح فتُسقط (البطل أوروغواي على البرازيل)
    page: 'List of Copa América finals',
    override: [1993],
    extra: { 1983: { wd: 'Q765782', label: '1983 Copa América' } },
    champions: { 1983: 'Uruguay national football team', 1993: 'Argentina national football team' },
    runners_up: { 1983: 'Brazil national football team', 1993: 'Mexico national football team', 2024: 'Colombia national football team' }   // 2024: الأرجنتين 1-0 كولومبيا بعد التمديد (ميامي)
  },
  'copa-libertadores': {   // Wikidata تنسب 1991 لسانتياغو واندررز و1997 لسبورتينغ كريستال و1998 لأتلتيكو بوكارامانغا، وتخلو 1993 من بطل — المرجع: قائمة نهائيات ليبرتادوريس
    page: 'List of Copa Libertadores finals',
    override: [1991, 1993, 1997, 1998],
    champions: { 1991: 'Colo-Colo', 1993: 'São Paulo FC', 1997: 'Cruzeiro Esporte Clube', 1998: 'CR Vasco da Gama' },
    runners_up: { 1991: 'Club Olimpia', 1993: 'Club Deportivo Universidad Católica', 1997: 'Club Sporting Cristal', 1998: 'Barcelona S.C.' }
  },
  'primeira-liga': {   // فحص 16 ديسمبر: 20 موسماً لبنفيكا بطلها في Wikidata كيان «النادي الرياضي» لا فريق الكرة فتُرفض، فظهر بورتو «الأكثر تتويجاً» (31) وبنفيكا 18 والصحيح 38 — المرجع: جدول الأبطال في صفحة Primeira Liga بويكيبيديا
    page: 'Primeira Liga',
    override: [1944, 1949, 1954, 1956, 1959, 1960, 1962, 1963, 1964, 1966, 1967, 1968, 1970, 1990, 2004, 2013, 2014, 2015, 2016, 2018],   // البطل فيها مسجل في Wikidata ككيان النادي متعدد الرياضات (Q2895813) فيُرفض، فنستبدله بنادي كرة القدم (Q131499)
    champions: { 1944: 'S.L. Benfica', 1949: 'S.L. Benfica', 1954: 'S.L. Benfica', 1956: 'S.L. Benfica', 1959: 'S.L. Benfica', 1960: 'S.L. Benfica', 1962: 'S.L. Benfica', 1963: 'S.L. Benfica', 1964: 'S.L. Benfica', 1966: 'S.L. Benfica', 1967: 'S.L. Benfica', 1968: 'S.L. Benfica', 1970: 'S.L. Benfica', 1990: 'S.L. Benfica', 2004: 'S.L. Benfica', 2013: 'S.L. Benfica', 2014: 'S.L. Benfica', 2015: 'S.L. Benfica', 2016: 'S.L. Benfica', 2018: 'S.L. Benfica' }
  },
  'taca-da-liga': {   // النسخ 2010/11 و2011/12 و2013/14 و2014/15 لبنفيكا مسجلة ككيان النادي متعدد الرياضات فتُرفض (ظهر بنفيكا 4 والصحيح 8)
    page: 'Taça da Liga',
    override: [2010, 2011, 2013, 2014],
    champions: { 2010: 'S.L. Benfica', 2011: 'S.L. Benfica', 2013: 'S.L. Benfica', 2014: 'S.L. Benfica' }
  },
  'egyptian-premier-league': {   // Wikidata تخلو من بطل 1958/59 و1960/61 و1962/63 و1979/80–1982/83 و1984/85–1986/87 و1988/89 و2025/26، وتتعارض في 2005/06 (البطل الأهلي) — المرجع: جدول أبطال الدوري المصري في ويكيبيديا؛ موسما 2011/12 و2012/13 لم يكتملا
    page: 'Egyptian Premier League',
    override: [2005],
    cancelled: [2011, 2012],
    champions: { 1958: 'Al Ahly SC', 1960: 'Al Ahly SC', 1962: 'Tersana SC', 1979: 'Al Ahly SC', 1980: 'Al Ahly SC', 1981: 'Al Ahly SC', 1982: 'Al Mokawloon Al Arab SC', 1984: 'Al Ahly SC', 1985: 'Al Ahly SC', 1986: 'Al Ahly SC', 1988: 'Al Ahly SC', 2005: 'Al Ahly SC', 2025: 'Zamalek SC' }
  },
  'caf-champions-league': {   // فحص 7 ديسمبر: Wikidata تخلو من بطل 1971 و2003 و2004 و2019/20 و2020/21 و2023/24 و2024/25 و2025/26، ولا تربط نسختي 2021/22 و2022/23 بالبطولة (فصار الأهلي 8 ألقاب والصحيح 12) — المرجع: جدول الأبطال في صفحة CAF Champions League بويكيبيديا
    page: 'CAF Champions League',
    extra: { 1971: { wd: 'cur-caf-champions-league-1971', label: '1971 African Cup of Champions Clubs', y2: 1971 }, 2021: { wd: 'Q105571854', label: '2021–22 CAF Champions League', y2: 2022 }, 2022: { wd: 'Q112661516', label: '2022–23 CAF Champions League', y2: 2023 } },
    champions: { 1971: 'Canon Yaoundé', 2003: 'Enyimba International F.C.', 2004: 'Enyimba International F.C.', 2019: 'Al Ahly SC', 2020: 'Al Ahly SC', 2021: 'Wydad AC', 2022: 'Al Ahly SC', 2023: 'Al Ahly SC', 2024: 'Pyramids FC', 2025: 'Mamelodi Sundowns F.C.' }
  },
  'premier-league': {   // Wikidata: عنصر «2020 Premier League» بسنة مفردة يكرر موسم 2019/20، وأهداف هاسلبانك في 2000/01 مسجلة 18 (رقمه في 1998/99) والصحيح 23
    // فحص 27 ديسمبر: نسخة 2025/26 ظهرت «متعارض — قيد المراجعة» والبطل أرسنال (لقبه الرابع، الأول منذ 22 عاماً — premierleague.com/en/news/4662306)
    page: 'Premier League Golden Boot', override: [2025], champions: { 2025: 'Arsenal F.C.' },
    drop: ['Q106542969'],
    goals: { Q833562: { Q223176: 23 } }
  },
  'coppa-italia': {   // فحص 31 ديسمبر: Wikidata تنسب نسخة 1940/41 لنادي كرة الصالات «Venezia Calcio a 5»، والبطل فينيسيا 3-3 ثم 1-0 على روما في إعادة النهائي — المرجع: صفحة 1940–41 Coppa Italia بويكيبيديا
    page: '1940–41 Coppa Italia',
    override: [1940],
    champions: { 1940: 'Venezia FC' },
    runners_up: { 1940: 'AS Roma' }
  },
  'serie-a': {   // لقبان سحبهما الاتحاد الإيطالي ولم يمنحهما لأي نادٍ: 1926/27 (تورينو — قضية رشوة) و2004/05 (يوفنتوس — كالتشيوبولي)؛ Wikidata ما زالت تنسبهما
    page: 'List of Italian football champions', champions: {},
    revoked: [1926, 2004]
  },
  'gulf-cup': {   // Wikidata تضع النسخة 23 (Q16120998) في 2016، والصحيح أنها أقيمت في الكويت 22 ديسمبر 2017 – 5 يناير 2018 (بطلها عُمان)
    page: 'Arabian Gulf Cup', champions: {},
    years: { Q16120998: 2017 }
  },
  'arab-cup': {
    page: 'List of FIFA Arab Cup finals',
    editions: [1963, 1964, 1966, 1985, 1988, 1992, 1998, 2002, 2009, 2012, 2021, 2025],
    cancelled: [2009],
    extra: { 2025: { wd: 'Q124401887', label: '2025 FIFA Arab Cup' } },   // نسخ غير مربوطة بالبطولة في Wikidata
    runners_up: { 2025: 'Jordan national football team' },
    champions: { 1963: 'Tunisia national football team', 1964: 'Iraq national football team', 1966: 'Iraq national football team', 1985: 'Iraq national football team', 1988: 'Iraq national football team', 1992: 'Egypt national football team', 1998: 'Saudi Arabia national football team', 2002: 'Saudi Arabia national football team', 2012: 'Morocco national football team', 2021: 'Algeria national football team', 2025: 'Morocco national football team' }
  }
};
async function curatedFill(c, seasons) {
  const K = CURATED[c.key]; if (!K) return 0;
  const RU = K.runners_up || {};
  // نسخ بطلها في Wikidata خاطئ: يُستبدل البطل (والوصيف إن وُثّق) بالمرجع المعتمد
  for (const s of seasons) if ((K.override || []).includes(s.y1) && K.champions[s.y1]) s.winners = s.winners.filter(x => !(x.rk == null || x.rk === 1 || (RU[s.y1] && x.rk === 2)));
  const miss = seasons.filter(s => K.champions[s.y1] && !s.winners.some(x => x.rk == null || x.rk === 1));
  const missRu = seasons.filter(s => RU[s.y1] && !s.winners.some(x => x.rk === 2));
  if (!miss.length && !missRu.length) return 0;
  const titles = [...new Set(miss.map(s => K.champions[s.y1]).concat(missRu.map(s => RU[s.y1])))];
  const r = await wpApi({ action: 'query', prop: 'pageprops', ppprop: 'wikibase_item|disambiguation', redirects: '1', titles: titles.slice(0, 50).join('|') });
  const q = r.query || {}, map = {}; (q.pages || []).forEach(p => { if (p.pageprops && p.pageprops.wikibase_item && !('disambiguation' in p.pageprops)) map[p.title] = p.pageprops.wikibase_item; });
  const via = t => { let x = t; for (const n of q.normalized || []) if (n.from === x) x = n.to; for (const n of q.redirects || []) if (n.from === x) x = n.to; return x; };
  let n = 0; for (const s of miss) { const w = map[via(K.champions[s.y1])]; if (w) { s.winners.push({ w, rk: 1, viaWiki: K.page }); n++; } }
  for (const s of missRu) { const w = map[via(RU[s.y1])]; if (w) { s.winners.push({ w, rk: 2, viaWiki: K.page }); n++; } }
  return n;
}

export async function importCompetition(env, c, jobId) {
  const t0 = now(), counts = { received: 0, accepted: 0, rejected: 0, review: 0, errors: 0 };
  const Q = await resolveComp(c);
  if (!Q) { await log(env, jobId, 'error', 'لم يُعثر على معرّف موثوق للبطولة: ' + c.en); throw new Error('تعذر التحقق من هوية البطولة'); }
  const compE = (await wdGet([Q], 'claims|labels|aliases'))[Q];
  const inception = (claims(compE, 'P571')[0] || {}).time || null;
  // إن كانت البطولة مسجلة سابقاً بمعرّف خاطئ (رياضة أخرى بالاسم نفسه) نصحّح المعرّف في السجل نفسه بدل إنشاء نسخة ثانية
  const old = await env.DB.prepare("SELECT id, wd FROM entities WHERE kind='competition' AND json_extract(data,'$.key')=?").bind(c.key).first();
  if (old && old.wd !== Q) {
    // إن كان المعرّف الصحيح مسجلاً أصلاً في كيان آخر، نحذف السجل الخاطئ ونعطي الرابط المختصر للكيان الصحيح (وإلا يفشل التحديث بقيد التفرد)
    const dup = await env.DB.prepare('SELECT id FROM entities WHERE wd=? AND id<>?').bind(Q, old.id).first();
    if (dup) {
      await env.DB.batch([
        env.DB.prepare('DELETE FROM achievements WHERE competition_id=?').bind(old.id),
        env.DB.prepare('DELETE FROM seasons WHERE competition_id=?').bind(old.id),
        env.DB.prepare('DELETE FROM aliases WHERE entity_id=?').bind(old.id),
        env.DB.prepare('DELETE FROM external_ids WHERE entity_id=?').bind(old.id),
        env.DB.prepare('DELETE FROM entities WHERE id=?').bind(old.id),
        env.DB.prepare("UPDATE entities SET slug=?, kind='competition', deleted_at=NULL, updated_at=? WHERE id=?").bind(c.key, now(), dup.id)
      ]);
      await log(env, jobId, 'info', `${c.ar}: حذف سجل بمعرّف خاطئ ${old.wd} واعتماد الكيان الصحيح ${Q}`);
    } else {
      await env.DB.batch([env.DB.prepare('UPDATE entities SET wd=?, updated_at=? WHERE id=?').bind(Q, now(), old.id), env.DB.prepare("DELETE FROM external_ids WHERE entity_id=? AND source='wikidata'").bind(old.id)]);
      await log(env, jobId, 'info', `${c.ar}: تصحيح معرّف البطولة من ${old.wd} إلى ${Q}`);
    }
  }
  const cs = await freeSlugs(env, [[Q, c.key]]);
  const cst = entityStmts(env, 'competition', Q, compE, { name_ar: c.ar, data: { key: c.key, type: c.type, scope: c.scope, org: c.org, tifo: c.tifo || null, wlogo: String(claims(compE, 'P154')[0] || '').slice(0, 200) || null, inception: inception ? inception.slice(1, 5) : null } }, cs[Q]);
  if (c.tifo) cst.push(env.DB.prepare('INSERT OR IGNORE INTO external_ids (entity_id,source,ext_id,created_at) SELECT id,?,?,? FROM entities WHERE wd=?').bind('tifo-comp', String(c.tifo), now(), Q));
  await env.DB.batch(cst);

  const rq = async q => { let e; for (let i = 0; i < 3; i++) { try { return await sparql(q); } catch (x) { e = x; await new Promise(r => setTimeout(r, 4000 * (i + 1))); } } throw e; };
  const rows = await rq(`SELECT ?s ?sl ?start ?end ?pit ?w ?rank WHERE {
    { ?s wdt:P3450 wd:${Q} } UNION { ?s wdt:P179 wd:${Q} }
    OPTIONAL { ?s rdfs:label ?sl FILTER(lang(?sl)='en') }
    OPTIONAL { ?s wdt:P580 ?start } OPTIONAL { ?s wdt:P582 ?end } OPTIONAL { ?s wdt:P585 ?pit }
    OPTIONAL { ?s p:P1346 ?st . ?st ps:P1346 ?w . OPTIONAL { ?st pq:P1352 ?rank } }
  } LIMIT 4000`);
  // المشاركون في النهائيات فقط (لاستخراج الوصيف) — استعلام خفيف منفصل
  const fparts = await rq(`SELECT ?s ?part WHERE { { ?s wdt:P3450 wd:${Q} } UNION { ?s wdt:P179 wd:${Q} } ?s rdfs:label ?sl FILTER(lang(?sl)='en' && CONTAINS(LCASE(?sl), 'final') && !CONTAINS(LCASE(?sl), 'semi') && !CONTAINS(LCASE(?sl), 'quarter')) ?s wdt:P1923 ?part } LIMIT 2000`).catch(() => []);
  const S = {};
  for (const b of rows) {
    const id = qid(qv(b, 's')); const s = S[id] = S[id] || { wd: id, label: qv(b, 'sl') || '', start: qv(b, 'start') || qv(b, 'pit') || '', end: qv(b, 'end') || '', winners: [], parts: [] };
    if (qv(b, 'w')) { const w = qid(qv(b, 'w')), rk = qv(b, 'rank') ? parseInt(qv(b, 'rank')) : null; if (!s.winners.some(x => x.w === w && x.rk === rk)) s.winners.push({ w, rk }); }
  }
  // الترتيب النهائي (المراكز 1-3) من مشاركات الموسم المرتبة — لاستخراج الوصيف والثالث في الدوريات
  const tbl = await rq(`SELECT ?s ?team ?rk WHERE { { ?s wdt:P3450 wd:${Q} } UNION { ?s wdt:P179 wd:${Q} } ?s p:P1923 ?pst . ?pst ps:P1923 ?team ; pq:P1352 ?rk . FILTER(?rk <= 3) } LIMIT 3000`).catch(() => []);
  for (const b of tbl) { const s = S[qid(qv(b, 's'))]; if (s) { const rk = parseInt(qv(b, 'rk')); s.table = s.table || {}; (s.table[rk] = s.table[rk] || []).push(qid(qv(b, 'team'))); } }
  // الهدافون (قائد إحصائي من نوع الأهداف) مع عدد الأهداف
  const sc = await rq(`SELECT ?s ?p ?g ?ofl ?crl ?pen ?par WHERE { { ?s wdt:P3450 wd:${Q} } UNION { ?s wdt:P179 wd:${Q} } ?s p:P3279 ?st . ?st ps:P3279 ?p . OPTIONAL { ?st pq:P1351 ?g } OPTIONAL { ?st pq:P642 ?of . ?of rdfs:label ?ofl FILTER(lang(?ofl)='en') } OPTIONAL { ?st pq:P1013 ?cr . ?cr rdfs:label ?crl FILTER(lang(?crl)='en') } OPTIONAL { ?p rdfs:label ?pen FILTER(lang(?pen)='en') } OPTIONAL { ?p rdfs:label ?par FILTER(lang(?par)='ar') } } LIMIT 3000`).catch(() => []);
  for (const b of sc) { const s = S[qid(qv(b, 's'))]; // P3279 يحمل أيضاً جوائز (أفضل لاعب/حارس/لاعب شاب) بمعيار P1013: نقبل معيار الأهداف فقط
    const isG = v => !v || /scor|\bgoals\b/i.test(v) && !/keeper/i.test(v);
    if (!s || !isG(qv(b, 'ofl')) || !isG(qv(b, 'crl'))) continue; const p = qid(qv(b, 'p')); s.scorers = s.scorers || []; if (!s.scorers.some(x => x.p === p)) s.scorers.push({ p, g: qv(b, 'g') ? parseInt(qv(b, 'g')) : null, en: qv(b, 'pen') || '', ar: qv(b, 'par') || '' }); }
  const KF = CURATED[c.key] || {};   // تصحيحات يدوية موثّقة: نسخ مكررة تُحذف، وأعداد أهداف خاطئة في Wikidata
  for (const w of KF.drop || []) delete S[w];
  for (const [sw, m] of Object.entries(KF.goals || {})) for (const x of ((S[sw] || {}).scorers || [])) if (m[x.p] != null) x.g = m[x.p];
  for (const [sw, re] of Object.entries(KF.scorerDrop || {})) if (S[sw] && S[sw].scorers) S[sw].scorers = S[sw].scorers.filter(x => !re.test(x.en || '') && !re.test(x.ar || ''));   // هدّاف خاطئ في Wikidata يُستبعد
  for (const b of fparts) { const s = S[qid(qv(b, 's'))]; if (s) { const pt = qid(qv(b, 'part')); if (!s.parts.includes(pt)) s.parts.push(pt); } }
  // النهائيات: تُستخدم لاستكمال البطل والوصيف للنسخة نفسها فقط (لا تُعرض كمواسم مستقلة)
  const SUB = /qualif|knockout|group stage|play-?off|preliminary|round|women|youth|u-?\d\d|under-\d|squad|statistics|bracket|draw|semi|quarter/i;
  const finals = {};
  for (const s of Object.values(S)) if (/\bfinals?\b/i.test(s.label) && !SUB.test(s.label)) {
    const y = +((s.label.match(/(\d{4})(?!.*\d{4})/) || [])[1] || (s.start || '').slice(0, 4)); const win = s.winners.filter(x => x.rk == null || x.rk === 1).map(x => x.w);
    if (y && win.length === 1) finals[y] = { w: win[0], ru: s.parts.length === 2 ? s.parts.find(p => p !== win[0]) : null, wd: s.wd };
  }
  const seasons = Object.values(S).filter(s => !SUB.test(s.label) && !/\bfinals?\b/i.test(s.label)).map(s => {
    const m = String(s.label).match(/(\d{4})\s*[–\-\/]\s*(\d{2,4})/) || String(s.label).match(/(\d{4})/);
    let y1 = m ? +m[1] : (s.start ? +s.start.slice(0, 4) : null), y2 = m && m[2] ? (m[2].length === 2 ? Math.floor(y1 / 100) * 100 + +m[2] : +m[2]) : (s.end ? +s.end.slice(0, 4) : y1);
    if (y2 && y1 && y2 < y1) y2 += 100;
    if (/_nt$/.test(c.type) && y2 && y1 && y2 - y1 > 1) y2 = y1;
    if (KF.years && KF.years[s.wd]) y1 = y2 = KF.years[s.wd];   // سنة نسخة خاطئة في Wikidata تُصحَّح من القائمة المراجعة
    return { ...s, y1, y2 };
  }).filter(s => s.y1 && s.y1 > 1850 && s.y1 <= new Date().getUTCFullYear() && (/\d{4}/.test(s.label) || s.start));
  // استكمال من النهائي (سنة النهائي = سنة نهاية الموسم) ومنع ازدواج النسخة نفسها
  for (const s of seasons) { const f = finals[s.y2 || s.y1]; if (!f) continue; const hasCh = s.winners.some(x => x.rk == null || x.rk === 1); if (!hasCh) s.winners.push({ w: f.w, rk: 1, viaFinal: f.wd }); if (f.ru && !s.winners.some(x => x.rk === 2)) s.winners.push({ w: f.ru, rk: 2, viaFinal: f.wd }); s.final = f.wd; }
  const KX = CURATED[c.key] && CURATED[c.key].extra;
  if (KX) for (const [y, x] of Object.entries(KX)) if (!seasons.some(s => s.y1 === +y)) seasons.push({ wd: x.wd, label: x.label, start: '', end: '', winners: [], parts: [], y1: +y, y2: +(x.y2 || y) });
  const KS = CURATED[c.key] && CURATED[c.key].synth ? CURATED[c.key] : null;
  if (KS) for (const y of KS.editions) if (!seasons.some(s => s.y1 === y)) { const y2 = (KS.spans || {})[y] || y; seasons.push({ wd: 'cur-' + c.key + '-' + y, synth: true, label: (y2 !== y ? y + '–' + String(y2).slice(2) : y) + ' ' + KS.en, start: '', end: '', winners: [], parts: [], y1: y, y2 }); }
  const byYear = {}; for (const s of seasons) { const k = s.y1 + '-' + s.y2; if (!byYear[k] || s.winners.length > byYear[k].winners.length) byYear[k] = s; }
  seasons.splice(0, seasons.length, ...Object.values(byYear));
  // بطولات المواسم الممتدة: صف بسنة مفردة (مثل «2020») يكرر موسم 2019/2020 الموجود — لا يُعدّ نسخة مستقلة
  if (!/_nt$/.test(c.type)) { const span = new Set(seasons.filter(s => s.y2 === s.y1 + 1).map(s => s.y2)); seasons.splice(0, seasons.length, ...seasons.filter(s => !(s.y1 === s.y2 && !s.synth && !String(s.wd).startsWith('cur-') && !(KX && KX[s.y1]) && span.has(s.y1)))); }
  let tableUsed = 0;
  const yr0 = new Date().getUTCFullYear();
  for (const s of seasons) {
    // جداول المواسم الحديثة في Wikidata قد تكون لقطة منتصف الموسم؛ نعتمد الترتيب النهائي للمواسم المنتهية منذ سنتين فأكثر فقط
    const T = s.table; if (!T || (s.y2 || s.y1) > yr0 - 2) continue;
    if (!(T[1] && new Set(T[1]).size === 1)) continue;
    const one = k => (T[k] && new Set(T[k]).size === 1) ? T[k][0] : null;
    const champs = [...new Set(s.winners.filter(x => x.rk == null || x.rk === 1).map(x => x.w))];
    if (one(1) && champs.length === 1 && one(1) !== champs[0]) { s.tableMismatch = true; continue; } // تعارض بين مصدرين داخل Wikidata: لا نستكمل
    if (!champs.length && one(1)) s.winners.push({ w: one(1), rk: 1, viaTable: true });
    if (one(2) && !s.winners.some(x => x.rk === 2)) { s.winners.push({ w: one(2), rk: 2, viaTable: true }); tableUsed++; }
    if (c.type === 'league' && one(3) && !s.winners.some(x => x.rk === 3)) s.winners.push({ w: one(3), rk: 3, viaTable: true });
  }
  if (CURATED[c.key] && CURATED[c.key].editions) { const ed = new Set(CURATED[c.key].editions); for (let i = seasons.length - 1; i >= 0; i--) if (!ed.has(seasons[i].y1)) seasons.splice(i, 1); }
  const wpUsed = await wpFill(c, seasons).catch(() => { counts.errors++; return 0; }) + await curatedFill(c, seasons).catch(() => { counts.errors++; return 0; });
  const KR = (CURATED[c.key] || {}).revoked || [];   // ألقاب مسحوبة رسمياً: لا بطل لتلك النسخة
  for (const s of seasons) if (KR.includes(s.y1)) s.winners = s.winners.filter(x => !(x.rk == null || x.rk === 1));
  counts.received = seasons.length;

  // أنواع الفائزين (نادٍ/منتخب) — نرفض اللاعبين والجوائز الفردية
  const wIds = [...new Set(seasons.flatMap(s => s.winners.map(x => x.w)))];
  const W = wIds.length ? await wdGet(wIds, 'claims|labels|aliases') : {};
  const kindOf = e => { const t = claims(e, 'P31').map(v => v.id); if (t.some(x => NT_TYPES.has(x)) || /national .*team/i.test(lab(e, 'en'))) return 'national_team'; if (t.some(x => CLUB_TYPES.has(x)) || !t.some(x => PLACE_TYPES.has(x)) && /\b(F\.?C|C\.?F|club|S\.?C|A\.?C|calcio|united|city|athletic|real|sporting)\b/i.test(lab(e, 'en'))) return 'club'; return null; };
  const ctry = [...new Set(wIds.flatMap(id => claims(W[id], 'P17').map(v => v.id).slice(0, 1).concat([(curClaim(W[id], 'P115') || {}).id].filter(Boolean))))];
  const C = ctry.length ? await wdGet(ctry, 'labels') : {};
  const TI = (await tifoIndex().catch(() => ({ idx: {} }))).idx || {};
  const entityOf = {}, plan = [], revq = [];
  for (const id of wIds) {
    const e = W[id], k = kindOf(e); if (!e || !k) { counts.rejected++; continue; }
    const keys = [lab(e, 'en')].concat(((e.aliases || {}).en || []).map(a => a.value)).flatMap(n => [n, String(n).replace(/^(FC|AFC|AC|AS|SS|SSC|SL|RC|RCD|CD|CF|UD|SD|SC|SV|VfB|VfL|TSG|BV|OGC|AJ|PSV|Club|Football Club)\s+/i, '').replace(/\s+(FC|F\.C\.|CF|C\.F\.|AFC|SC|S\.C\.|Club|Football Club|de Fútbol|CFC)$/i, '')]);
    // أسماء بديلة عامة من كلمة واحدة («United») كانت تربط وست هام وشيفيلد ودندي يونايتد بنادٍ اسمه «يونايتد» في تيفو
    const GEN = new Set(['united', 'city', 'athletic', 'athletico', 'real', 'sporting', 'racing', 'olympique', 'dynamo', 'dinamo', 'club', 'rovers', 'wanderers', 'albion', 'town', 'county', 'fc', 'sc', 'ac']);
    let cands = []; for (const k of keys) { const nk = nkey(k); if (nk.length < 5 || GEN.has(nk)) continue; const c2 = TI[nk]; if (c2 && c2.length) { cands = c2; break; } }
    let tifoId = null, nameAr = lab(e, 'ar') || null;
    if (cands.length === 1) { tifoId = cands[0][0]; if (cands[0][1]) nameAr = cands[0][1]; }
    else if (cands.length > 1) { counts.review++; revq.push(env.DB.prepare('INSERT OR IGNORE INTO data_review_queue (kind,ref,detail,created_at) VALUES (?,?,?,?)').bind('tifo-match', id, JSON.stringify({ name: lab(e, 'en'), candidates: cands.map(x => x[0]) }), now())); }
    const inc = (claims(e, 'P571')[0] || {}).time, cq = (claims(e, 'P17')[0] || {}).id, vq = k === 'club' ? (curClaim(e, 'P115') || {}).id : null;
    // المنتخب الأول يُسمّى باسم دولته دائماً، ولا يُقبل ربط تيفو إذا كان اسمه العربي لا يحمل اسم الدولة (مثل ربط الأردن بنادٍ اسمه «ليبورتيدي»)
    if (k === 'national_team' && cq && lab(C[cq], 'ar') && !/women|under|u-?\d\d|olympic|youth|b team/i.test(lab(e, 'en'))) {
      // منتخبات بريطانيا الأربعة تتبع المملكة المتحدة في Wikidata لكنها تلعب باسمها (بطل 1966 إنجلترا لا «المملكة المتحدة»)
      // وكذلك منتخبات الأقاليم التابعة (تاهيتي وكاليدونيا الجديدة تتبعان فرنسا: بطل أوقيانوسيا 2012 ظهر «فرنسا» — فحص 28 ديسمبر)
      const ca = NT_OWN[String(lab(e, 'en')).replace(/( men's)? national (association )?(football|soccer) team$/i, '')] || lab(C[cq], 'ar'); if (tifoId && cands[0][1] && !arN(cands[0][1]).includes(arN(ca))) tifoId = null; nameAr = ca; }
    plan.push({ id, k, e, tifoId, extra: { name_ar: nameAr, data: { founded: inc ? inc.slice(1, 5) : null, country: cq ? (lab(C[cq], 'ar') || lab(C[cq], 'en')) : null, stadium: vq && C[vq] ? (lab(C[vq], 'ar') || lab(C[vq], 'en')) : null, stadiumWd: vq || null, tifo: tifoId, wlogo: String(claims(e, 'P154')[0] || '').slice(0, 200) || null } } });
    entityOf[id] = true;
  }
  const yrS = new Date().getUTCFullYear();
  for (const s of seasons) {
    // إذا حمل بعض المدرجين عدد أهداف فالبقية جوائز أخرى بلا معيار (حارس/أفضل لاعب) — لا يُعرضون هدّافين
    if (s.scorers && s.scorers.some(x => x.g != null)) s.scorers = s.scorers.filter(x => x.g != null);
    if (!s.scorers || !s.scorers.length || s.scorers.length > 4 || (s.y2 || s.y1) >= yrS && !s.winners.length) { s.scorers = []; continue; }
    for (const x of s.scorers) if (x.en && !plan.some(p => p.id === x.p)) plan.push({ id: x.p, k: 'player', e: { labels: { en: { value: x.en }, ...(x.ar ? { ar: { value: x.ar } } : {}) } }, extra: { name_ar: x.ar || null, data: {} } });
  }
  const sl = await freeSlugs(env, plan.map(x => [x.id, slugify(lab(x.e, 'en'))]));
  let st = revq;
  for (const x of plan) {
    st = st.concat(entityStmts(env, x.k, x.id, x.e, x.extra, sl[x.id]));
    if (x.tifoId) st.push(env.DB.prepare('INSERT OR IGNORE INTO external_ids (entity_id,source,ext_id,created_at) SELECT id,?,?,? FROM entities WHERE wd=?').bind('tifo', String(x.tifoId), now(), x.id));
  }
  for (let i = 0; i < st.length; i += 400) await env.DB.batch(st.slice(i, i + 400));

  // المواسم والإنجازات (استبدال آمن لسجلات المصدر نفسه فقط، كلها بأوامر مجمّعة)
  const yr = new Date().getUTCFullYear(), stS = [], stA = [], usedSlug = new Set();
  const exS = await env.DB.prepare('SELECT wd, slug FROM seasons WHERE competition_id=(SELECT id FROM entities WHERE wd=?)').bind(Q).all();
  const sOwn = {}; exS.results.forEach(x => { sOwn[x.wd] = x.slug; usedSlug.add(x.slug); });
  for (const s of seasons) {
    const teams = s.winners.filter(x => entityOf[x.w]);
    const champs = [...new Set(teams.filter(x => x.rk === 1 || x.rk == null).map(x => x.w))];
    const ranked1 = [...new Set(teams.filter(x => x.rk === 1).map(x => x.w))];
    const champ = ranked1.length === 1 ? ranked1[0] : champs.length === 1 ? champs[0] : null;
    const conflict = !champ && champs.length > 1;
    // في الدوريات: مراكز الوصيف والثالث للمواسم الحديثة جداً قد تكون لقطة غير نهائية في المصدر، فلا نعتمدها حتى تمر سنتان
    const recent = c.type === 'league' && (s.y2 || s.y1) > yr - 2;
    const runner = recent ? [] : [...new Set(teams.filter(x => x.rk === 2).map(x => x.w))], third = recent ? [] : [...new Set(teams.filter(x => x.rk === 3).map(x => x.w))];
    const label = s.y2 && s.y2 !== s.y1 ? s.y1 + '/' + s.y2 : String(s.y1);
    const status = ((CURATED[c.key] || {}).cancelled || []).includes(s.y1) ? 'cancelled' : KR.includes(s.y1) ? 'revoked' : conflict ? 'conflict' : champ ? (runner.length === 1 ? 'complete' : 'partial') : (s.y2 >= yr && !seasonOver(s.y1, s.y2) ? 'in_progress' : 'unverified');
    let slug = sOwn[s.wd] || c.key + '-' + (s.y2 && s.y2 !== s.y1 ? s.y1 + '-' + s.y2 : s.y1);
    if (!sOwn[s.wd] && usedSlug.has(slug)) { slug += '-' + s.wd.toLowerCase(); counts.review++; stA.push(env.DB.prepare('INSERT OR IGNORE INTO data_review_queue (kind,ref,detail,created_at) VALUES (?,?,?,?)').bind('season-dup', s.wd, JSON.stringify({ slug, label: s.label }), now())); }
    usedSlug.add(slug);
    const wiki = (s.winners.find(x => x.viaWiki && x.w === champ) || {}).viaWiki, srcs = JSON.stringify((s.synth ? [] : [{ title: 'Wikidata ' + s.wd, url: 'https://www.wikidata.org/wiki/' + s.wd }]).concat(s.final ? [{ title: 'Wikidata (النهائي) ' + s.final, url: 'https://www.wikidata.org/wiki/' + s.final }] : []).concat(wiki ? [{ title: 'Wikipedia: ' + wiki, url: 'https://en.wikipedia.org/wiki/' + encodeURIComponent(wiki.replace(/ /g, '_')) }] : [])), t = now();
    stS.push(env.DB.prepare(`INSERT INTO seasons (competition_id,label,y1,y2,slug,wd,status,sources,checked_at,created_at,updated_at) SELECT id,?,?,?,?,?,?,?,?,?,? FROM entities WHERE wd=?
      ON CONFLICT(wd) DO UPDATE SET label=excluded.label, y1=excluded.y1, y2=excluded.y2, status=excluded.status, sources=excluded.sources, checked_at=excluded.checked_at, updated_at=excluded.updated_at`).bind(label, s.y1, s.y2, slug, s.wd, status, srcs, t, t, t, Q));
    stA.push(env.DB.prepare("DELETE FROM achievements WHERE source IN ('wikidata','wikipedia') AND season_id=(SELECT id FROM seasons WHERE wd=?)").bind(s.wd));
    const add = (w, kind, pos, trust, src) => stA.push(env.DB.prepare(`INSERT OR IGNORE INTO achievements (season_id,competition_id,entity_id,kind,position,category,trust,source,sources,checked_at,created_at)
      SELECT (SELECT id FROM seasons WHERE wd=?), (SELECT id FROM entities WHERE wd=?), (SELECT id FROM entities WHERE wd=?), ?,?,?,?,?,?,?,?`).bind(s.wd, Q, w, kind, pos, 'official', trust, src || 'wikidata', srcs, t, t));
    if (conflict) { counts.review++; champs.forEach(w => add(w, 'champion', 1, 'conflict')); stA.push(env.DB.prepare('INSERT OR IGNORE INTO data_conflicts (kind,ref,detail,created_at) VALUES (?,?,?,?)').bind('season-champion', s.wd, JSON.stringify({ season: c.ar + ' ' + label, candidates: champs }), t)); }
    else if (champ) { add(champ, 'champion', 1, 'reliable', wiki ? 'wikipedia' : 'wikidata'); counts.accepted++; }
    if (s.tableMismatch) { counts.review++; stA.push(env.DB.prepare('INSERT OR IGNORE INTO data_review_queue (kind,ref,detail,created_at) VALUES (?,?,?,?)').bind('table-mismatch', s.wd, JSON.stringify({ season: c.ar + ' ' + label, note: 'البطل في الترتيب النهائي يختلف عن البطل المسجل' }), t)); }
    for (const x of (s.scorers || []).filter(x => x.en)) stA.push(env.DB.prepare(`INSERT OR IGNORE INTO achievements (season_id,competition_id,entity_id,kind,position,value,category,trust,source,sources,checked_at,created_at)
      SELECT (SELECT id FROM seasons WHERE wd=?), (SELECT id FROM entities WHERE wd=?), (SELECT id FROM entities WHERE wd=?), 'top_scorer', 1, ?, 'official', 'reliable', 'wikidata', ?, ?, ?`).bind(s.wd, Q, x.p, x.g != null ? String(x.g) : null, srcs, t, t));
    if (runner.length === 1) add(runner[0], 'runner_up', 2, 'reliable');
    if (third.length === 1) add(third[0], 'third', 3, 'reliable');
  }
  for (let i = 0; i < stS.length; i += 400) await env.DB.batch(stS.slice(i, i + 400));
  for (let i = 0; i < stA.length; i += 400) await env.DB.batch(stA.slice(i, i + 400));
  // تنظيف ما استورده النظام سابقاً ولم يعد نسخة صالحة (أدوار تمهيدية/مكررات) — مع تسجيل العملية
  const keep = JSON.stringify(seasons.map(x => x.wd));
  const gone = await env.DB.prepare('SELECT COUNT(*) n FROM seasons WHERE competition_id=(SELECT id FROM entities WHERE wd=?) AND wd NOT IN (SELECT value FROM json_each(?))').bind(Q, keep).first();
  if (gone && gone.n) {
    await env.DB.batch([env.DB.prepare("DELETE FROM achievements WHERE source IN ('wikidata','wikipedia') AND season_id IN (SELECT id FROM seasons WHERE competition_id=(SELECT id FROM entities WHERE wd=?) AND wd NOT IN (SELECT value FROM json_each(?)))").bind(Q, keep),
      env.DB.prepare('DELETE FROM seasons WHERE competition_id=(SELECT id FROM entities WHERE wd=?) AND wd NOT IN (SELECT value FROM json_each(?)) AND id NOT IN (SELECT season_id FROM achievements)').bind(Q, keep)]);
    await log(env, jobId, 'info', `${c.ar}: أزيلت ${gone.n} نسخة غير صالحة من استيراد سابق (أدوار تمهيدية أو مكررات)`);
  }
  await log(env, jobId, 'info', `${c.ar}: ${wpUsed} بطلاً من ويكيبيديا (مصدر ثانٍ) · ${tableUsed} وصيفاً من الترتيب النهائي · ${counts.received} موسماً، ${counts.accepted} بطلاً معتمداً، ${counts.review} للمراجعة، ${counts.rejected} مرفوضاً`);
  await env.DB.prepare("UPDATE data_sources SET last_fetch=?, last_status='ok' WHERE id='wikidata'").bind(now()).run();
  return { ...counts, started: t0 };
}

// دورة مجدولة: دفعة واحدة آمنة (قفل + نقطة استكمال + إعادة محاولة متدرجة)
// تصحيح ملاعب الأندية المخزنة: الملعب الحالي بدل أول قيمة تاريخية (100 نادٍ في كل تشغيل حتى الانتهاء)
export async function stadiumFix(env) {
  if (!env.DB || !env.ARTICLES) return;
  const off = +(await env.ARTICLES.get('enc:stadfix') || 0); if (off < 0) return;
  const r = (await env.DB.prepare(`SELECT id,wd,data FROM entities WHERE kind='club' AND wd IS NOT NULL AND deleted_at IS NULL ORDER BY id LIMIT 100 OFFSET ?`).bind(off).all()).results;
  if (!r.length) { await env.ARTICLES.put('enc:stadfix', '-1'); return; }
  const W = await wdGet(r.map(x => x.wd), 'claims');
  const cur = Object.fromEntries(r.map(x => [x.id, (curClaim(W[x.wd], 'P115') || {}).id || null]));
  const need = [...new Set(Object.values(cur).filter(Boolean))], S = need.length ? await wdGet(need, 'labels') : {};
  const ups = [];
  for (const x of r) { const d = JSON.parse(x.data || '{}'), q = cur[x.id];
    if (q && q !== d.stadiumWd) { d.stadiumWd = q; d.stadium = lab(S[q], 'ar') || lab(S[q], 'en') || d.stadium; ups.push(env.DB.prepare('UPDATE entities SET data=? WHERE id=?').bind(JSON.stringify(d), x.id)); } }
  if (ups.length) await env.DB.batch(ups);
  await env.ARTICLES.put('enc:stadfix', String(off + r.length));
}
export async function encCron(env, force, onlyKey) {
  if (onlyKey) return encCron1(env, force, onlyKey);
  const out = []; for (let i = 0; i < 6; i++) { const r = await encCron1(env, force, null); out.push(r); if (r.idle || r.skipped || r.error) break; }
  return out.length === 1 ? out[0] : { ok: true, runs: out.length, received: out.reduce((a, r) => a + (r.received || 0), 0), accepted: out.reduce((a, r) => a + (r.accepted || 0), 0) };
}
async function encCron1(env, force, onlyKey) {
  if (!env.DB) return { skipped: 'قاعدة الموسوعة غير مربوطة' };
  await encSchema(env);
  const KV = env.ARTICLES;
  if (!(await dbLock(env, 'enc', 300))) return { skipped: 'دفعة أخرى قيد التشغيل' };
  try {
    const t = now();
    const job = onlyKey ? await env.DB.prepare('SELECT * FROM import_jobs WHERE scope=?').bind(onlyKey).first()
      : await env.DB.prepare(`SELECT * FROM import_jobs WHERE (status IN ('pending','failed') AND attempts < 6 AND (next_run IS NULL OR next_run <= ?)) OR (status='done' AND next_run <= ?) OR (status='running' AND attempts < 6 AND started_at <= ?) ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'failed' THEN 1 ELSE 2 END, priority, next_run LIMIT 1`).bind(t, t, new Date(Date.now() - 1800e3).toISOString()).first();   // دفعة انقطعت (انتهى وقت التشغيل) تبقى «running» للأبد — تُستأنف بعد 30 دقيقة
    if (!job) return { idle: true };
    const c = ENC_COMPS.find(x => x.key === job.scope); if (!c) return { error: 'بطولة غير معروفة' };
    await env.DB.prepare("UPDATE import_jobs SET status='running', started_at=?, attempts=attempts+1 WHERE id=?").bind(t, job.id).run();
    try {
      const r = await importCompetition(env, c, job.id);
      await env.DB.prepare("UPDATE import_jobs SET status='done', finished_at=?, next_run=?, received=?, accepted=?, rejected=?, review=?, errors=0, attempts=0, last_error=NULL, cursor=? WHERE id=?")
        .bind(now(), new Date(Date.now() + 7 * 864e5).toISOString(), r.received, r.accepted, r.rejected, r.review, 'all-seasons', job.id).run();
      return { ok: true, job: job.id, ...r };
    } catch (e) {
      const back = Math.min(48, Math.pow(2, (job.attempts || 0) + 1));
      await env.DB.prepare("UPDATE import_jobs SET status='failed', errors=errors+1, last_error=?, finished_at=?, next_run=? WHERE id=?").bind(String(e.message).slice(0, 300), now(), new Date(Date.now() + back * 3600e3).toISOString(), job.id).run();
      await log(env, job.id, 'error', e.message);
      return { error: e.message, job: job.id };
    }
  } finally { await dbUnlock(env, 'enc'); }
}

/* ---------- اللاعبون (التوسعة الكبرى 16 ديسمبر 2026): استيراد البارزين من أندية الموسوعة + إثراء الملف من Wikidata فقط ---------- */
// player_info منفصل عن entities.data لأن استيراد البطولات يعيد كتابة data للهدّافين في كل تحديث أسبوعي
const PL_SQL = [
  `CREATE TABLE IF NOT EXISTS player_info (entity_id INTEGER PRIMARY KEY, data TEXT, sl INTEGER DEFAULT 0, updated_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS ix_pinfo_sl ON player_info(sl)`,
  `CREATE TABLE IF NOT EXISTS player_teams (player_id INTEGER NOT NULL, team_wd TEXT NOT NULL, y1 INTEGER, y2 INTEGER, apps INTEGER, goals INTEGER, nt INTEGER DEFAULT 0, UNIQUE(player_id, team_wd, y1))`,
  `CREATE INDEX IF NOT EXISTS ix_pteams_team ON player_teams(team_wd)`
];
let plReady = false;
async function plSchema(env) { if (plReady) return; await env.DB.batch(PL_SQL.map(s => env.DB.prepare(s))); plReady = true; }
const wdTime = v => { if (!v || !v.time) return null; const t = v.time.replace(/^\+/, ''); return (v.precision || 11) >= 11 ? t.slice(0, 10) : t.slice(0, 4); };
const wdYear = v => { const t = wdTime(v); return t ? +t.slice(0, 4) : null; };
const stmts = (e, p) => (((e && e.claims) || {})[p] || []).filter(c => c.rank !== 'deprecated' && c.mainsnak && c.mainsnak.datavalue);
const qual = (c, p) => (((c.qualifiers || {})[p] || [])[0] || {}).datavalue;
const amt = dv => dv && dv.value && dv.value.amount != null ? Math.round(+dv.value.amount) : null;
// المرحلة 1: لاعبون بارزون (12 رابطاً على الأقل في ويكيبيديا + اسم عربي في Wikidata) من أندية ومنتخبات الموسوعة، 6 فرق في كل تشغيل
async function plImport(env) {
  const off = +(await env.ARTICLES.get('enc:plimp') || 0); if (off < 0) return 0;
  const T = (await env.DB.prepare(`SELECT e.wd FROM entities e LEFT JOIN achievements a ON a.entity_id=e.id AND a.kind='champion' WHERE e.kind IN ('club','national_team') AND e.wd LIKE 'Q%' AND e.deleted_at IS NULL GROUP BY e.id ORDER BY COUNT(a.id) DESC, e.id LIMIT 6 OFFSET ?`).bind(off).all()).results;
  if (!T.length) { await env.ARTICLES.put('enc:plimp', '-1'); return 0; }
  const rows = await sparql(`SELECT ?p ?ar ?en (MAX(?s) AS ?n) WHERE { VALUES ?club { ${T.map(x => 'wd:' + x.wd).join(' ')} } ?p wdt:P54 ?club; wdt:P106 wd:Q937857; wikibase:sitelinks ?s. FILTER(?s >= 12) ?p rdfs:label ?ar FILTER(lang(?ar)='ar') OPTIONAL { ?p rdfs:label ?en FILTER(lang(?en)='en') } } GROUP BY ?p ?ar ?en LIMIT 4000`);
  const P = {}; for (const b of rows) { const id = qid(qv(b, 'p')); if (!P[id]) P[id] = { ar: qv(b, 'ar'), en: qv(b, 'en') || '', n: +qv(b, 'n') || 0 }; }
  const ids = Object.keys(P); let added = 0;
  for (let i = 0; i < ids.length; i += 300) {
    const ch = ids.slice(i, i + 300), sl = await freeSlugs(env, ch.map(id => [id, slugify(P[id].en) || id.toLowerCase()])), t = now(), st = [];
    for (const id of ch) { const x = P[id];
      if (/[A-Za-z]/.test(x.ar)) continue;   // اسم «عربي» بحروف لاتينية = لا تسمية عربية حقيقية
      st.push(env.DB.prepare(`INSERT OR IGNORE INTO entities (kind,slug,wd,name_ar,name_en,data,status,trust,created_at,updated_at) VALUES ('player',?,?,?,?,'{}','published','reliable',?,?)`).bind(sl[id], id, x.ar, x.en || null, t, t));
      st.push(env.DB.prepare(`INSERT INTO player_info (entity_id,data,sl,updated_at) SELECT id,NULL,?,NULL FROM entities WHERE wd=? AND kind='player' ON CONFLICT(entity_id) DO UPDATE SET sl=MAX(player_info.sl, excluded.sl)`).bind(x.n, id));
      for (const n of [x.ar, x.en].filter(Boolean)) st.push(env.DB.prepare('INSERT OR IGNORE INTO aliases (entity_id,name,norm,lang) SELECT id,?,?,? FROM entities WHERE wd=?').bind(n, normName(n), /[؀-ۿ]/.test(n) ? 'ar' : 'en', id));
      added++; }
    for (let j = 0; j < st.length; j += 400) await env.DB.batch(st.slice(j, j + 400));
  }
  await env.ARTICLES.put('enc:plimp', String(off + T.length));
  return added;
}
// المرحلة 2: ملف كل لاعب (الميلاد، الجنسية، المركز، الطول، القدم، المسيرة مع المباريات والأهداف، الجوائز) — 60 لاعباً في كل تشغيل، الأشهر أولاً
async function plEnrich(env) {
  // اللاعبون الهدّافون القدامى (بلا صف في player_info) يُضافون للطابور أيضاً
  await env.DB.prepare(`INSERT OR IGNORE INTO player_info (entity_id,data,sl) SELECT id,NULL,0 FROM entities WHERE kind='player' AND wd LIKE 'Q%' AND id NOT IN (SELECT entity_id FROM player_info) LIMIT 500`).run();
  const R = (await env.DB.prepare(`SELECT e.id, e.wd FROM player_info i JOIN entities e ON e.id=i.entity_id WHERE (i.data IS NULL OR i.updated_at < ?) AND e.wd LIKE 'Q%' ORDER BY (i.data IS NULL) DESC, i.sl DESC LIMIT 60`).bind(new Date(Date.now() - 45 * 864e5).toISOString()).all()).results;
  if (!R.length) return 0;
  // ملفات المشاهير كبيرة (مراجع كثيرة): 20 لاعباً في كل طلب لإبقاء الذاكرة والمعالجة في حدها
  const W = {}; for (let i = 0; i < R.length; i += 20) Object.assign(W, await wdGet(R.slice(i, i + 20).map(x => x.wd), 'claims'));
  const need = new Set(), info = {};
  for (const x of R) {
    const e = W[x.wd]; if (!e || !e.claims) { info[x.id] = { none: 1 }; continue; }
    const one = p => { const s = stmts(e, p)[0]; return s ? s.mainsnak.datavalue.value : null; };
    const ids = p => stmts(e, p).map(s => (s.mainsnak.datavalue.value || {}).id).filter(Boolean);
    const h = stmts(e, 'P2048').map(s => s.mainsnak.datavalue.value).find(v => v && v.amount);
    const hcm = h ? (/Q11573$/.test(h.unit) ? Math.round(+h.amount * 100) : /Q174728$/.test(h.unit) ? Math.round(+h.amount) : null) : null;
    const car = stmts(e, 'P54').map(s => [s.mainsnak.datavalue.value.id, wdYear(qual(s, 'P580') && qual(s, 'P580').value), wdYear(qual(s, 'P582') && qual(s, 'P582').value), amt(qual(s, 'P1350')), amt(qual(s, 'P1351'))]).filter(c => c[0]);
    car.sort((a, b) => (a[1] || 9999) - (b[1] || 9999));
    const aw = stmts(e, 'P166').map(s => [s.mainsnak.datavalue.value.id, wdYear(qual(s, 'P585') && qual(s, 'P585').value)]).filter(a => a[0]).slice(0, 60);
    const d = { b: wdTime(one('P569')), dd: wdTime(one('P570')), sx: (one('P21') || {}).id === 'Q6581072' ? 'f' : 'm', pl: ids('P19').slice(0, 1), ct: ids('P27').slice(0, 3), pos: ids('P413').slice(0, 3), h: hcm && hcm > 140 && hcm < 220 ? hcm : null, ft: ids('P552').slice(0, 1), car: car.slice(0, 40), aw };
    [...d.pl, ...d.ct, ...d.pos, ...d.ft, ...d.car.map(c => c[0]), ...d.aw.map(a => a[0])].forEach(q => need.add(q));
    info[x.id] = d;
  }
  const L = need.size ? await wdGet([...need], 'labels') : {};
  const st = [], t = now();
  for (const x of R) {
    const d = info[x.id];
    if (!d.none) { d.L = {}; for (const q of [...d.pl, ...d.ct, ...d.pos, ...d.ft, ...d.car.map(c => c[0]), ...d.aw.map(a => a[0])]) if (L[q]) d.L[q] = [lab(L[q], 'ar'), lab(L[q], 'en')];
      // منتخب أو فريق أول/رديف: الاسم الإنجليزي يحدد المنتخبات (national … team / U-21 …)
      d.car = d.car.map(c => c.concat([/national|olympic|\bunder[- ]?\d|\bU-?\d\d\b/i.test((d.L[c[0]] || [])[1] || '') ? 1 : 0])); }
    st.push(env.DB.prepare('UPDATE player_info SET data=?, updated_at=? WHERE entity_id=?').bind(JSON.stringify(d), t, x.id));
    st.push(env.DB.prepare('DELETE FROM player_teams WHERE player_id=?').bind(x.id));
    if (!d.none) for (const c of d.car) st.push(env.DB.prepare('INSERT OR IGNORE INTO player_teams (player_id,team_wd,y1,y2,apps,goals,nt) VALUES (?,?,?,?,?,?,?)').bind(x.id, c[0], c[1], c[2], c[3], c[4], c[5]));
  }
  for (let j = 0; j < st.length; j += 400) await env.DB.batch(st.slice(j, j + 400));
  return R.length;
}
export async function playerCron(env) {
  if (!env.DB || !env.ARTICLES) return;
  await encSchema(env); await plSchema(env);
  if (!(await dbLock(env, 'encpl', 600))) return;
  try {
    const a = await plImport(env).catch(async e => { await log(env, 'players', 'error', 'استيراد اللاعبين: ' + e.message); return 0; });
    const b = await plEnrich(env).catch(async e => { await log(env, 'players', 'error', 'إثراء ملفات اللاعبين: ' + e.message); return 0; });
    if (a || b) await env.ARTICLES.put('enc:plstat', JSON.stringify({ at: now(), imported: a, enriched: b }));
  } finally { await dbUnlock(env, 'encpl'); }
}
const AR_MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const arDate = s => !s ? '' : s.length === 4 ? s : (+s.slice(8, 10)) + ' ' + AR_MON[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4);
const ageOf = (b, dd) => { if (!b || b.length < 10 || dd) return null; const n = new Date(), d = new Date(b + 'T00:00:00Z'); let a = n.getUTCFullYear() - d.getUTCFullYear(); if (n.getUTCMonth() < d.getUTCMonth() || (n.getUTCMonth() === d.getUTCMonth() && n.getUTCDate() < d.getUTCDate())) a--; return a > 0 && a < 120 ? a : null; };
const nApps = n => n == 1 ? 'مباراة واحدة' : n == 2 ? 'مباراتان' : n >= 3 && n <= 10 ? n + ' مباريات' : n + ' مباراة';
// اسم عنصر مرجعي: العربي من Wikidata، وإلا الإنجليزي داخل ltr (كل نص ظاهر بالعربية والأسماء الأجنبية داخل ltr)
const qName = (d, q) => { const x = (d.L || {})[q] || []; return x[0] && !/[A-Za-z]/.test(x[0]) ? hx(x[0]) : x[1] ? '<span class="ltr">' + hx(x[1]) + '</span>' : ''; };
const qText = (d, q) => { const x = (d.L || {})[q] || []; return x[0] && !/[A-Za-z]/.test(x[0]) ? x[0] : ''; };
async function playerBlock(env, e) {
  const pi = await env.DB.prepare('SELECT data, sl FROM player_info WHERE entity_id=?').bind(e.id).first().catch(() => null);
  const d = pi && pi.data ? (() => { try { return JSON.parse(pi.data); } catch (x) { return null; } })() : null;
  if (!d || d.none) return { html: '', facts: 0, d: null };
  const car = d.car || [], teamQs = [...new Set(car.map(c => c[0]))];
  const ours = teamQs.length ? (await env.DB.prepare(`SELECT * FROM entities WHERE wd IN (SELECT value FROM json_each(?)) AND deleted_at IS NULL`).bind(JSON.stringify(teamQs)).all()).results : [];
  const O = {}; ours.forEach(x => { O[x.wd] = x; });
  const tName = q => O[q] ? '<a href="' + entUrl(O[q]) + '">' + hx(nm(O[q])) + '</a>' : qName(d, q);
  const tPlain = q => O[q] ? nm(O[q]) : qText(d, q);
  const age = ageOf(d.b, d.dd), f = d.sx === 'f';
  const facts = [['الاسم بالإنجليزية', e.name_en ? '<span class="ltr">' + hx(e.name_en) + '</span>' : ''], ['تاريخ الميلاد', d.b ? hx(arDate(d.b)) + (age ? ' (' + age + ' عاماً)' : '') : ''], ['تاريخ الوفاة', d.dd ? hx(arDate(d.dd)) : ''], ['مكان الميلاد', (d.pl || []).map(q => qName(d, q)).filter(Boolean).join('، ')],
    ['الجنسية', (d.ct || []).map(q => qName(d, q)).filter(Boolean).join('، ')], ['المركز', (d.pos || []).map(q => qName(d, q)).filter(Boolean).join('، ')], ['الطول', d.h ? d.h + ' سم' : ''], ['القدم المفضلة', (d.ft || []).map(q => qName(d, q)).filter(Boolean).join('')]].filter(x => x[1]);
  const row = c => '<tr><td>' + tName(c[0]) + '</td><td>' + (c[1] ? c[1] + (c[2] && c[2] !== c[1] ? '–' + c[2] : c[2] ? '' : '–') : '—') + '</td><td>' + (c[3] != null ? c[3] : '—') + '</td><td>' + (c[4] != null ? c[4] : '—') + '</td></tr>';
  const tbl = (L, h) => L.length ? '<section><h2>' + h + '</h2><div class="enc-tbl-w"><table class="enc-tbl"><thead><tr><th>الفريق</th><th>الفترة</th><th>المباريات</th><th>الأهداف</th></tr></thead><tbody>' + L.filter(c => tName(c[0])).map(row).join('') + '</tbody></table></div></section>' : '';
  const clubs = car.filter(c => !c[5]), nts = car.filter(c => c[5]);
  const aw = (d.aw || []).filter(a => qName(d, a[0]));
  // نبذة من الحقائق المخزنة وحدها
  const S = [], n = nm(e), ctT = (d.ct || []).map(q => qText(d, q)).filter(Boolean), posT = (d.pos || []).map(q => qText(d, q)).filter(Boolean), plT = (d.pl || []).map(q => qText(d, q)).filter(Boolean);
  S.push(n + (f ? ' لاعبة' : ' لاعب') + ' كرة قدم' + (ctT.length ? (f ? ' تحمل' : ' يحمل') + ' جنسية ' + ctT.join(' و') : '') + (d.b ? '، ' + (f ? 'وُلدت' : 'وُلد') + (d.b.length === 4 ? ' عام ' : ' في ') + arDate(d.b) + (plT.length ? ' في ' + plT[0] : '') : '') + (posT.length ? '، ومركز' + (f ? 'ها ' : 'ه ') + posT.join(' و') : '') + '.');
  const cn = [...new Set(clubs.map(c => c[0]))].filter(q => tPlain(q));
  if (cn.length) S.push((f ? 'لعبت' : 'لعب') + ' في مسيرت' + (f ? 'ها' : 'ه') + ' مع ' + (cn.length === 1 ? 'فريق واحد هو ' + tPlain(cn[0]) : cn.length === 2 ? 'فريقين هما ' + tPlain(cn[0]) + ' و' + tPlain(cn[1]) : cn.length + (cn.length <= 10 ? ' فرق' : ' فريقاً') + '، منها ' + cn.slice(0, 3).map(tPlain).join(' و')) + '.');
  const nt0 = nts.filter(c => c[3] != null && !/\bunder|U-?\d|olympic/i.test(((d.L || {})[c[0]] || [])[1] || '')).sort((a, b) => b[3] - a[3])[0];
  if (nt0 && tPlain(nt0[0])) S.push((f ? 'وخاضت' : 'وخاض') + ' مع ' + tPlain(nt0[0]) + ' ' + nApps(nt0[3]) + (nt0[4] != null ? ' ' + (nt0[4] ? (f ? 'سجلت' : 'سجل') + ' فيها ' + nG(nt0[4]) : 'دون أهداف') : '') + ' وفق Wikidata.');
  if (aw.length) S.push('ويضم سجل' + (f ? 'ها' : 'ه') + ' ' + (aw.length === 1 ? 'جائزة فردية واحدة' : aw.length === 2 ? 'جائزتين فرديتين' : aw.length + (aw.length <= 10 ? ' جوائز وتكريمات' : ' جائزة وتكريماً')) + ' موثقة.');
  const html = '<p class="enc-intro">' + hx(S.join(' ')) + '</p>' +
    (facts.length ? '<dl class="enc-facts">' + facts.map(x => '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>').join('') + '</dl>' : '') +
    tbl(clubs, 'المسيرة مع الأندية') + tbl(nts, 'المسيرة الدولية') +
    (aw.length ? '<section><h2>الجوائز والتكريمات</h2><div class="enc-chips">' + aw.map(a => '<span>' + qName(d, a[0]) + (a[1] ? ' · ' + a[1] : '') + '</span>').join('') + '</div></section>' : '');
  return { html, facts: facts.length + car.length, d };
}
async function pagePlayerList(env, page) {
  await plSchema(env);
  const pg = Math.max(1, Math.min(200, +page || 1)), per = 120;
  const [cnt, r] = await Promise.all([env.DB.prepare(`SELECT COUNT(*) n FROM player_info i JOIN entities e ON e.id=i.entity_id WHERE i.data IS NOT NULL AND i.data NOT LIKE '{"none"%'`).first(),
    env.DB.prepare(`SELECT e.slug, e.name_ar, e.name_en, e.kind, i.data FROM player_info i JOIN entities e ON e.id=i.entity_id WHERE i.data IS NOT NULL AND i.data NOT LIKE '{"none"%' ORDER BY i.sl DESC, e.id LIMIT ? OFFSET ?`).bind(per, (pg - 1) * per).all()]);
  const pages = Math.ceil((cnt.n || 0) / per);
  const html = crumbs([['موسوعة AZ SPORT', '/encyclopedia'], ['اللاعبون']]) + '<h1 class="enc-h1">لاعبو كرة القدم في الموسوعة</h1><p class="enc-intro">' + (cnt.n || 0) + ' ملفاً للاعبين بارزين، مرتبة حسب الشهرة، مع المسيرة مع الأندية والمنتخبات والجوائز من Wikidata. استخدم البحث في صفحة الموسوعة الرئيسية للوصول لأي لاعب.</p>' +
    '<div class="enc-grid">' + r.results.map(x => { let d = {}; try { d = JSON.parse(x.data); } catch (e) {} const pos = (d.pos || []).map(q => qText(d, q)).filter(Boolean)[0] || '', ct = (d.ct || []).map(q => qText(d, q)).filter(Boolean)[0] || '';
      return '<a class="enc-card" href="/encyclopedia/player/' + encodeURIComponent(x.slug) + '"><b>' + hx(nm(x)) + '</b><small>' + hx([pos, ct].filter(Boolean).join(' · ')) + '</small>' + (d.b ? '<span>' + hx(d.b.slice(0, 4)) + '</span>' : '') + '</a>'; }).join('') + '</div>' +
    (pages > 1 ? '<nav class="enc-pn">' + (pg > 1 ? '<a href="/encyclopedia/players?page=' + (pg - 1) + '">→ السابق</a>' : '<span></span>') + '<span>صفحة ' + pg + ' من ' + pages + '</span>' + (pg < pages ? '<a href="/encyclopedia/players?page=' + (pg + 1) + '">التالي ←</a>' : '<span></span>') + '</nav>' : '') + srcNote();
  return { title: 'لاعبو كرة القدم: المسيرة والجوائز' + (pg > 1 ? ' (صفحة ' + pg + ')' : '') + ' — موسوعة AZ SPORT', desc: 'ملفات لاعبي كرة القدم البارزين في موسوعة AZ SPORT: تاريخ الميلاد والمركز والمسيرة مع الأندية والمنتخبات والجوائز، مع المصادر.', html, index: (cnt.n || 0) > 0 };
}
// لاعبون بارزون مرّوا بالنادي أو المنتخب (من ملفات اللاعبين المثراة)
async function teamPlayers(env, wd) {
  if (!/^Q\d+$/.test(wd || '')) return '';
  await plSchema(env);
  const r = (await env.DB.prepare(`SELECT e.slug, e.name_ar, e.name_en, e.kind, MIN(t.y1) y1, MAX(COALESCE(t.y2, t.y1)) y2, SUM(t.apps) apps, SUM(t.goals) goals FROM player_teams t JOIN entities e ON e.id=t.player_id JOIN player_info i ON i.entity_id=e.id WHERE t.team_wd=? GROUP BY e.id ORDER BY i.sl DESC LIMIT 40`).bind(wd).all().catch(() => ({ results: [] }))).results;
  if (!r.length) return '';
  return '<section><h2>لاعبون بارزون في تاريخه</h2><div class="enc-tbl-w"><table class="enc-tbl"><thead><tr><th>اللاعب</th><th>الفترة</th><th>المباريات</th><th>الأهداف</th></tr></thead><tbody>' +
    r.map(x => '<tr><td><a href="/encyclopedia/player/' + encodeURIComponent(x.slug) + '">' + hx(nm(x)) + '</a></td><td>' + (x.y1 ? x.y1 + (x.y2 && x.y2 !== x.y1 ? '–' + x.y2 : '') : '—') + '</td><td>' + (x.apps != null ? x.apps : '—') + '</td><td>' + (x.goals != null ? x.goals : '—') + '</td></tr>').join('') + '</tbody></table></div><p class="muted">الأرقام من Wikidata للمواسم المسجلة فيه، وقد لا تشمل كل المباريات.</p></section>';
}
// فهرس الملاعب: ملاعب أندية الموسوعة (من القاعدة فقط بلا طلبات خارجية)
async function pageStadiumList(env) {
  const r = (await env.DB.prepare(`SELECT json_extract(data,'$.stadiumWd') q, MAX(json_extract(data,'$.stadium')) n, MAX(json_extract(data,'$.country')) c, GROUP_CONCAT(slug || '|' || COALESCE(name_ar, name_en), '¦') cl FROM entities WHERE kind='club' AND deleted_at IS NULL AND json_extract(data,'$.stadiumWd') LIKE 'Q%' GROUP BY q ORDER BY c, n`).all()).results;
  const by = {}; r.splice(0, r.length, ...r.filter(x => x.n && !/^Q\d+$/.test(x.n))); r.forEach(x => { (by[x.c || 'دول أخرى'] = by[x.c || 'دول أخرى'] || []).push(x); });
  const html = crumbs([['موسوعة AZ SPORT', '/encyclopedia'], ['الملاعب']]) + '<h1 class="enc-h1">ملاعب كرة القدم في الموسوعة</h1><p class="enc-intro">' + r.length + ' ملعباً تستضيف مباريات أندية الموسوعة، مع السعة وسنة الافتتاح والأندية المستضيفة في صفحة كل ملعب.</p>' +
    Object.entries(by).map(([c, L]) => '<section><h2>' + hx(c) + '</h2><div class="enc-tbl-w"><table class="enc-tbl"><thead><tr><th>الملعب</th><th>الأندية</th></tr></thead><tbody>' + L.map(x => '<tr><td><a href="/encyclopedia/stadium/' + hx(x.q) + '">' + (/[A-Za-z]/.test(x.n || '') ? '<span class="ltr">' + hx(x.n) + '</span>' : hx(x.n || x.q)) + '</a></td><td>' + String(x.cl || '').split('¦').slice(0, 6).map(s => { const [sl, nn] = s.split('|'); return '<a href="/encyclopedia/club/' + encodeURIComponent(sl) + '">' + hx(AR_FIX[nn] || nn) + '</a>'; }).join('، ') + '</td></tr>').join('') + '</tbody></table></div></section>').join('') + srcNote();
  return { title: 'ملاعب كرة القدم وأنديتها — موسوعة AZ SPORT', desc: 'فهرس ملاعب أندية موسوعة AZ SPORT مرتبة حسب الدولة، مع السعة وسنة الافتتاح والأندية المستضيفة.', html, index: r.length > 0 };
}
// فهرس الاتحادات: اتحادات منتخبات الموسوعة باستعلام واحد محفوظ 30 يوماً
async function pageFederationList(env) {
  const nts = (await env.DB.prepare(`SELECT wd, name_ar, name_en, slug, kind, data FROM entities WHERE kind='national_team' AND wd LIKE 'Q%' AND deleted_at IS NULL`).all()).results;
  const key = String(nts.length) + '-' + (nts.map(x => x.wd).sort().join('').length);
  const feds = nts.length ? await cached('fedlist', key, 2592000, async () => {
    const rows = await sparql(`SELECT ?nt ?f ?ar ?en ?inc WHERE { VALUES ?nt { ${nts.map(x => 'wd:' + x.wd).join(' ')} } ?nt wdt:P127|wdt:P137|wdt:P749 ?f. OPTIONAL{?f rdfs:label ?ar FILTER(lang(?ar)="ar")} OPTIONAL{?f rdfs:label ?en FILTER(lang(?en)="en")} OPTIONAL{?f wdt:P571 ?inc} }`);
    const o = {}; rows.forEach(b => { const f = qid(qv(b, 'f')); o[f] = o[f] || { q: f, ar: qv(b, 'ar') || '', en: qv(b, 'en') || '', inc: (qv(b, 'inc') || '').slice(0, 4), nts: [] }; const n = qid(qv(b, 'nt')); if (!o[f].nts.includes(n)) o[f].nts.push(n); });
    return Object.values(o);
  }, NOCTX).catch(() => []) : [];
  const N = {}; nts.forEach(x => { N[x.wd] = x; });
  const html = crumbs([['موسوعة AZ SPORT', '/encyclopedia'], ['الاتحادات']]) + '<h1 class="enc-h1">اتحادات كرة القدم الوطنية</h1><p class="enc-intro">' + feds.length + ' اتحاداً وطنياً تتبع لها منتخبات الموسوعة، مع سنة التأسيس والمقر والعضوية في صفحة كل اتحاد.</p>' +
    '<div class="enc-tbl-w"><table class="enc-tbl"><thead><tr><th>الاتحاد</th><th>التأسيس</th><th>المنتخب</th></tr></thead><tbody>' + feds.sort((a, b) => (a.ar || a.en).localeCompare(b.ar || b.en, 'ar')).map(f => '<tr><td><a href="/encyclopedia/federation/' + hx(f.q) + '">' + (f.ar && !/[A-Za-z]/.test(f.ar) ? hx(f.ar) : '<span class="ltr">' + hx(f.en) + '</span>') + '</a></td><td>' + hx(/^\d{4}$/.test(f.inc) ? f.inc : '—') + '</td><td>' + f.nts.filter(n => N[n]).map(n => '<a href="' + entUrl(N[n]) + '">' + hx(nm(N[n])) + '</a>').join('، ') + '</td></tr>').join('') + '</tbody></table></div>' + srcNote();
  return { title: 'اتحادات كرة القدم الوطنية — موسوعة AZ SPORT', desc: 'فهرس الاتحادات الوطنية لكرة القدم في موسوعة AZ SPORT مع سنوات التأسيس والمنتخبات التابعة.', html, index: feds.length > 0 };
}

/* ---------- قراءات مشتركة ---------- */
async function entityBySlug(env, kinds, slug) { return env.DB.prepare(`SELECT * FROM entities WHERE slug=? AND kind IN (${kinds.map(() => '?').join(',')}) AND deleted_at IS NULL`).bind(slug, ...kinds).first(); }
const AR_EN = { 'Tampereen Pallo-Veikot': 'تامبيرين بالو-فيكوت', 'Enamul Haque': 'إنامول حق', 'Sarfraz Rasool': 'سرفراز رسول', 'I. M. Vijayan': 'آي إم فيجايان', 'Mekelle 70 Enderta FC': 'مقلي 70 إندرتا', 'Budapesti TC': 'بودابست تي سي', 'Bocskai FC': 'بوتشكاي', 'III. Kerületi TUE': 'الدائرة الثالثة تي يو إي', 'FC Sopron': 'شوبرون', 'Szolnoki MÁV FC': 'سولنوكي ماف', 'Soroksár FC': 'شوروكشار', 'Zawisza Bydgoszcz': 'زاويشا بيدغوشتش', 'Digenis Akritas Morphou FC': 'ديغينيس أكريتاس مورفو', 'Krung Thai Bank F.C.': 'كرونغ تاي بنك', 'Bangkok Bank F.C.': 'بنك بانكوك', 'TTM Lopburi F.C.': 'تي تي إم لوبوري', 'BBCU F.C.': 'بي بي سي يو', 'Air Force United F.C.': 'إير فورس يونايتد', 'Raymond Gunemba': 'ريموند غونيمبا', 'Jacques Haeko': 'جاك هايكو', 'Myo Hlaing Win': 'ميو هلاينغ وين', 'Natipong Sritong-In': 'ناتيبونغ سريتونغ-إن', 'Dalian Yingbo F.C.': 'داليان ينغبو', 'Wanderers F.C.': 'واندررز', 'FC Porto B': 'بورتو ب', 'Nantawat Tansopa': 'نانتاوات تانسوبا', 'Football Club Les Aigles du Congo': 'ليزيغل دو كونغو', 'FC 13 Sofia': 'إف سي 13 صوفيا', 'AS 23 Sofia': 'إيه إس 23 صوفيا', 'FC Shipka Sofia': 'شيبكا صوفيا', 'Club de Deportes Green Cross': 'غرين كروس', 'RC Strasbourg Alsace': 'ستراسبورغ', 'Bursaspor': 'بورصة سبور', 'Royal Racing Club de Bruxelles': 'راسينغ كلوب بروكسل', 'C.D. Huíla': 'ديبورتيفو دا هويلا', 'Colentina A.C. București': 'كولينتينا بوخارست', 'United Ploiești': 'يونايتد بلويشتي', 'Româno-Americană București': 'رومانو أمريكانا بوخارست', 'Malmö FF Herr': 'مالمو', 'Malmö FF': 'مالمو', 'Inder Singh': 'إندر سينغ', 'Arnoldo Iguarán': 'أرنولدو إيغواران', 'Francisco Bertocchi': 'فرانسيسكو بيرتوكي', 'José Ernâni da Rosa': 'جوزيه إرناني دا روزا', 'Daniel Onega': 'دانيال أونيغا', 'Bruno Marioni': 'برونو ماريوني', 'Horacio Chiorazzo': 'هوراسيو تشيوراسو', 'Çetinkaya Türk S.K.': 'تشيتينكايا تورك' };   // أندية ولاعبون بلا اسم عربي في Wikidata ظهروا بالإنجليزية (زاويشا بيدغوشتش: بطل كأس بولندا 2013/2014؛ ديغينيس مورفو: الدوري القبرصي؛ إندر سينغ: هدّاف كأس آسيا 1964؛ داليان ينغبو: بطل الدوري الصيني 2026؛ ميو هلاينغ وين وناتيبونغ سريتونغ-إن: هدّافا بطولة آسيان 1998 و1996؛ غونيمبا وهايكو: هدّافا كأس أمم أوقيانوسيا 2016 و2012)
// «نادي الغزلان» لقب نادي الرمثا الأردني (غزلان الشمال، بطل 1981 و1982 — ويكيبيديا Al-Ramtha SC) ظهر بدل اسمه في قائمة أبطال الدوري الأردني (فحص 26 ديسمبر)
const AR_FIX = { 'نادي الغزلان': 'الرمثا', 'نادي بودابست': 'إم تي كي بودابست', 'غوانغجو إفرغراند تاوباو': 'غوانغتشو إيفرغراند', 'غوانغجو إفرغراند': 'غوانغتشو إيفرغراند', 'ريفربليت': 'ريفر بليت', 'نادي ريفربليت': 'ريفر بليت', 'اورلاندو بيراتس': 'أورلاندو بايرتس', 'فلم 2 تيلبورخ': 'فيليم الثاني', 'نادي فلم 2 تيلبورخ': 'فيليم الثاني' };   // تسميات عربية خاطئة في Wikidata
const nm = e => { let n = (e && (e.name_ar || AR_EN[e.name_en] || e.name_en)) || ''; n = AR_FIX[n] || n; return e && e.kind === 'national_team' ? n.replace(/^منتخب\s+/, '').replace(/\s+(الوطني\s+)?(لكرة القدم|للرجال)(\s+للرجال)?$/, '').trim() : n.replace(/^نادي\s+(?=\S+\s+\S)/, ''); };
const D = e => { try { return JSON.parse(e.data || '{}'); } catch (x) { return {}; } };
const logo = tid => tid ? `https://images.fotmob.com/image_resources/logo/teamlogo/${tid}.png` : null;
// أعلام المنتخبات: اسم الدولة بالإنجليزية (من Wikidata) ← رمز ISO ← صورة العلم من flagcdn
const ISO = { kuwait:'kw','saudi arabia':'sa',iraq:'iq',qatar:'qa','united arab emirates':'ae',oman:'om',bahrain:'bh',yemen:'ye',egypt:'eg',morocco:'ma',tunisia:'tn',algeria:'dz',jordan:'jo',syria:'sy',lebanon:'lb',palestine:'ps',libya:'ly',sudan:'sd',mauritania:'mr',iran:'ir',japan:'jp','south korea':'kr','korea republic':'kr',australia:'au',kyrgyzstan:'kg',tajikistan:'tj',thailand:'th',vietnam:'vn',india:'in',indonesia:'id','north korea':'kp',myanmar:'mm',singapore:'sg',malaysia:'my',syria:'sy',iceland:'is',finland:'fi',slovakia:'sk',slovenia:'si',bulgaria:'bg',albania:'al','bosnia and herzegovina':'ba','north macedonia':'mk',georgia:'ge',armenia:'am',azerbaijan:'az',kazakhstan:'kz',mali:'ml','burkina faso':'bf',guinea:'gn','cape verde':'cv',kenya:'ke',uganda:'ug',tanzania:'tz',angola:'ao',zimbabwe:'zw',gabon:'ga',togo:'tg',benin:'bj',niger:'ne',madagascar:'mg',mozambique:'mz',malawi:'mw','equatorial guinea':'gq',jamaica:'jm','costa rica':'cr',honduras:'hn',panama:'pa','el salvador':'sv',haiti:'ht','trinidad and tobago':'tt','new zealand':'nz',china:'cn','china pr':'cn',uzbekistan:'uz',nigeria:'ng',ghana:'gh',cameroon:'cm','ivory coast':'ci',"côte d'ivoire":'ci',senegal:'sn',zambia:'zm','south africa':'za','dr congo':'cd',congo:'cg',ethiopia:'et',brazil:'br',argentina:'ar',uruguay:'uy',chile:'cl',colombia:'co',peru:'pe',paraguay:'py',bolivia:'bo',ecuador:'ec',venezuela:'ve',mexico:'mx','united states':'us',canada:'ca',germany:'de','west germany':'de',france:'fr',italy:'it',spain:'es',england:'gb-eng',portugal:'pt',netherlands:'nl',belgium:'be',greece:'gr',denmark:'dk',croatia:'hr',sweden:'se',czechoslovakia:'cz','czech republic':'cz',russia:'ru','soviet union':'ru',hungary:'hu',poland:'pl',switzerland:'ch',austria:'at',turkey:'tr',scotland:'gb-sct',wales:'gb-wls',serbia:'rs',yugoslavia:'rs',norway:'no',ireland:'ie','republic of ireland':'ie',romania:'ro',ukraine:'ua' };
// شعار النادي من Wikimedia Commons (خاصية P154 في Wikidata) حين لا يتوفر شعار من مزود البيانات
const wlogo = f => f ? 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(String(f).replace(/ /g, '_')) + '?width=64' : null;
function flagOf(row) {
  const n = String((row && row.name_en) || '').toLowerCase().replace(/\s*(men's\s+)?(national\s+)?(association\s+)?(football|soccer)?\s*(national\s+)?team.*$/, '').replace(/\s+men's$/, '').trim();
  const c = ISO[n]; return c ? 'https://flagcdn.com/w80/' + c + '.png' : null;
}

function entUrl(e) { return '/encyclopedia/' + (e.kind === 'national_team' ? 'national-team' : e.kind) + '/' + encodeURIComponent(e.slug); }
const nG = n => n == null ? '' : n == 1 ? 'هدف واحد' : n == 2 ? 'هدفان' : n >= 3 && n <= 10 ? n + ' أهداف' : n + ' هدفاً';

/* ---------- واجهات JSON ---------- */
export async function encApi(url, env) {
  if (!env.DB) return json({ error: 'غير متاح' }, 503);
  await encSchema(env);
  const p = url.pathname.replace('/enc/', ''), q = k => url.searchParams.get(k) || '';
  if (p === 'search') {
    const s = q('q').trim().slice(0, 60); if (s.length < 2) return json({ results: [] });
    const n = normName(s);
    const r = await env.DB.prepare(`SELECT DISTINCT e.id,e.kind,e.slug,e.name_ar,e.name_en,e.data FROM entities e WHERE e.deleted_at IS NULL AND (e.id IN (SELECT entity_id FROM aliases WHERE norm LIKE ?) OR e.name_ar LIKE ?) LIMIT 20`).bind('%' + n + '%', '%' + s + '%').all();
    const se = await env.DB.prepare(`SELECT s.slug,s.label,e.name_ar FROM seasons s JOIN entities e ON e.id=s.competition_id WHERE (e.name_ar LIKE ? OR e.name_en LIKE ?) AND s.label LIKE ? LIMIT 6`).bind('%' + s.replace(/\d.*/, '').trim() + '%', '%' + s.replace(/\d.*/, '').trim() + '%', '%' + ((s.match(/\d{4}/) || [''])[0]) + '%').all();
    return json({ results: r.results.map(e => ({ kind: e.kind, name: nm(e), url: entUrl(e), logo: logo(D(e).tifo) })).concat(/\d{4}/.test(s) ? se.results.map(x => ({ kind: 'season', name: x.name_ar + ' ' + x.label, url: '/encyclopedia/season/' + x.slug })) : []) }, 200, 300);
  }
  if (p === 'team') {
    const tid = q('tid'); if (!/^\d+$/.test(tid)) return json({ error: 'رقم غير صحيح' }, 400);
    const e = await env.DB.prepare(`SELECT e.* FROM external_ids x JOIN entities e ON e.id=x.entity_id WHERE x.source='tifo' AND x.ext_id=?`).bind(tid).first();
    if (!e) return json({ found: false }, 200, 3600);
    return json({ found: true, url: entUrl(e), name: nm(e), founded: D(e).founded, stadium: D(e).stadium || null, titles: await titlesOf(env, e.id) }, 200, 3600);
  }
  if (p === 'pl') {   // ربط صفحة اللاعب الحالية بملفه في الموسوعة عبر معرّف Wikidata
    const wd = q('wd'); if (!/^Q\d{1,10}$/.test(wd)) return json({ error: 'رقم غير صحيح' }, 400);
    const e = await env.DB.prepare(`SELECT slug FROM entities WHERE wd=? AND kind='player' AND deleted_at IS NULL`).bind(wd).first();
    return json(e ? { url: '/encyclopedia/player/' + encodeURIComponent(e.slug) } : { url: null }, 200, 3600);
  }
  if (p === 'comp') {
    const e = await env.DB.prepare(`SELECT e.slug FROM external_ids x JOIN entities e ON e.id=x.entity_id WHERE x.source='tifo-comp' AND x.ext_id=?`).bind(q('tifo')).first();
    return json(e ? { url: '/encyclopedia/competition/' + e.slug } : { url: null }, 200, 3600);
  }
  return json({ error: 'غير معروف' }, 404);
}
async function titlesOf(env, entityId) {
  const r = await env.DB.prepare(`SELECT a.kind, s.label, s.slug AS sslug, s.y1, c.name_ar AS cname, c.slug AS cslug FROM achievements a JOIN seasons s ON s.id=a.season_id JOIN entities c ON c.id=a.competition_id WHERE a.entity_id=? AND a.trust IN ('confirmed','reliable') ORDER BY c.name_ar, s.y1`).bind(entityId).all();
  const by = {};
  for (const x of r.results) { const g = by[x.cslug] = by[x.cslug] || { comp: x.cname, slug: x.cslug, champion: [], runner_up: [], third: [] }; (g[x.kind] || []).push({ label: x.label, slug: x.sslug }); }
  return Object.values(by).sort((a, b) => b.champion.length - a.champion.length);
}

/* ---------- الصفحات (تُبنى من الخادم كاملة لمحركات البحث) ---------- */
const crumbs = L => '<nav class="enc-crumbs" aria-label="مسار التنقل"><a href="/">الرئيسية</a>' + L.map(x => x[1] ? '<span>/</span><a href="' + x[1] + '">' + hx(x[0]) + '</a>' : '<span>/</span><b>' + hx(x[0]) + '</b>').join('') + '</nav>';
// موسم مقسوم انتهى عامه (بعد يوليو من سنة نهايته أو قبلها) لا يُعرض «جارٍ» حتى لو حُفظ كذلك عند الاستيراد (موسم 2025/2026 ظهر «جارٍ» في ديسمبر 2026)
const seasonOver = (y1, y2) => { const n = new Date(), yr = n.getUTCFullYear(); return y2 != null && (y2 < yr || (y2 === yr && y1 != null && y1 !== y2 && n.getUTCMonth() >= 7)); };
const stOf = s => s.status === 'in_progress' && seasonOver(s.y1, s.y2) ? 'unverified' : s.status;
const badge = (k, map) => '<span class="enc-st st-' + hx(k) + '">' + hx((map || ST_AR)[k] || k) + '</span>';
const srcNote = extra => '<section class="enc-src"><h2>المصادر والترخيص</h2><p>البيانات التاريخية من <a href="https://www.wikidata.org" target="_blank" rel="noopener">Wikidata</a> (رخصة CC0)، وأسماء الأندية العربية وشعاراتها من مزود البيانات <a href="https://tifo.elyoxe.com" target="_blank" rel="noopener">tifo.elyoxe.com</a>. ' + (extra || '') + '</p><p class="muted">لا تعني «مكتمل وفق المصادر المتاحة» أن كل معلومة تاريخية معروفة، بل أن البيانات المتاحة من المصادر المعتمدة عولجت وتحقق منها النظام.</p></section>';
// شعار البطولة: الحالي الرسمي فقط (مزود البيانات ← Wikidata P154 ← أيقونة كأس بهوية الموقع)
const TROPHY = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#E0B04F" stroke-width="1.8" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0V4z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6M10 17h4"/></svg>';
const LOGO_ID = { 'fa-cup': 132, 'copa-del-rey': 138, 'coppa-italia': 141, 'dfb-pokal': 209, 'coupe-de-france': 134, 'copa-america': 44, 'afc-asian-cup': 290, 'africa-cup-of-nations': 289, 'uefa-euro': 50, 'fifa-world-cup': 77, 'fifa-club-world-cup': 78, 'afc-champions-league': 525 };
function compLogo(c, size) {
  const d = D(c), k = ENC_COMPS.find(x => x.key === d.key), tid = d.tifo || (k && k.tifo) || LOGO_ID[d.key];
  const src = tid ? 'https://images.fotmob.com/image_resources/logo/leaguelogo/' + tid + '.png' : wlogo(d.wlogo);
  return '<span class="enc-clogo" style="width:' + size + 'px;height:' + size + 'px">' + (src ? '<img src="' + hx(src) + '" alt="" width="' + (size - 8) + '" height="' + (size - 8) + '" loading="lazy" onerror="this.remove()">' : TROPHY) + '</span>';
}
function teamChip(row) {
  if (!row) return '<span class="muted">—</span>';
  const d = D(row), lg = logo(d.tifo) || (row.kind === 'national_team' ? flagOf(row) : null) || wlogo(d.wlogo);
  return '<a class="enc-team" href="' + entUrl(row) + '">' + (lg ? '<img src="' + lg + '" alt="" width="22" height="22" loading="lazy">' : '<i class="enc-dot"></i>') + '<span' + (/[A-Za-z]/.test(nm(row)) ? ' class="ltr"' : '') + '>' + hx(nm(row)) + '</span></a>';   // الأسماء الأجنبية (هدّافون بلا اسم عربي في Wikidata) داخل ltr
}

async function pageHub(env) {
  const [cnt, comps, top, latest] = await Promise.all([
    env.DB.prepare(`SELECT (SELECT COUNT(*) FROM entities WHERE kind='competition') c, (SELECT COUNT(*) FROM seasons) s, (SELECT COUNT(*) FROM entities WHERE kind='club') k, (SELECT COUNT(*) FROM entities WHERE kind='national_team') n, (SELECT COUNT(*) FROM achievements WHERE trust IN ('confirmed','reliable')) a, (SELECT COUNT(*) FROM player_info WHERE data IS NOT NULL AND data NOT LIKE '{"none"%') p`).first().catch(() => env.DB.prepare(`SELECT (SELECT COUNT(*) FROM entities WHERE kind='competition') c, (SELECT COUNT(*) FROM seasons) s, (SELECT COUNT(*) FROM entities WHERE kind='club') k, (SELECT COUNT(*) FROM entities WHERE kind='national_team') n, (SELECT COUNT(*) FROM achievements WHERE trust IN ('confirmed','reliable')) a, 0 p`).first()),
    env.DB.prepare(`SELECT e.*, (SELECT COUNT(*) FROM seasons s WHERE s.competition_id=e.id) ns FROM entities e WHERE kind='competition' ORDER BY ns DESC`).all(),
    env.DB.prepare(`SELECT e.*, COUNT(*) t FROM achievements a JOIN entities e ON e.id=a.entity_id WHERE a.kind='champion' AND a.trust IN ('confirmed','reliable') GROUP BY e.id ORDER BY t DESC LIMIT 12`).all(),
    env.DB.prepare(`SELECT s.slug,s.label,s.updated_at,c.name_ar FROM seasons s JOIN entities c ON c.id=s.competition_id WHERE s.status IN ('complete','partial') ORDER BY s.updated_at DESC, s.y1 DESC LIMIT 8`).all()
  ]);
  { const seen = new Set(); comps.results = comps.results.filter(c => { const k = D(c).key || c.id; if (seen.has(k)) return false; seen.add(k); return true; }); }
  const cards = comps.results.map(c => { const d = D(c); return '<a class="enc-card" href="/encyclopedia/competition/' + hx(c.slug) + '">' + compLogo(c, 48) + '<b>' + hx(nm(c)) + '</b><small>' + hx(TYPE_AR[d.type] || '') + ' · ' + hx(d.scope || '') + '</small><span>' + c.ns + ' نسخة/موسم</span></a>'; }).join('');
  const sections = [['البطولات', '/encyclopedia/competitions'], ['الأندية', '/encyclopedia/clubs'], ['المنتخبات', '/encyclopedia/national-teams'], ['اللاعبون', '/encyclopedia/players'], ['الملاعب', '/encyclopedia/stadiums'], ['الاتحادات', '/encyclopedia/federations'], ['سجل الإنجازات والأرقام القياسية', '/encyclopedia/records'], ['المواسم والأرشيف', '/encyclopedia/competitions']];
  const html = crumbs([['موسوعة AZ SPORT']]) +
    '<header class="enc-hero"><h1>موسوعة AZ SPORT</h1><p>مرجع عربي موثّق لتاريخ كرة القدم: البطولات ونسخها، الأبطال والوصفاء، وسجل إنجازات الأندية والمنتخبات — كل معلومة مسجلة مرة واحدة، مرتبطة بمصدرها، وتظهر في كل صفحة تخصها.</p>' +
    '<form class="enc-search" action="/encyclopedia/search" role="search" onsubmit="return false"><input class="inp" id="encQ" type="search" placeholder="ابحث عن بطولة أو نادٍ أو منتخب أو لاعب أو موسم (مثال: دوري أبطال أوروبا 2005)" aria-label="بحث في الموسوعة" autocomplete="off"><div id="encRes" class="enc-res" role="listbox"></div></form>' +
    '<div class="enc-kpis"><span><b>' + cnt.c + '</b>بطولة</span><span><b>' + cnt.s + '</b>نسخة وموسماً</span><span><b>' + cnt.k + '</b>نادياً</span><span><b>' + cnt.n + '</b>منتخباً</span>' + (cnt.p ? '<span><b>' + cnt.p + '</b>لاعباً</span>' : '') + '<span><b>' + cnt.a + '</b>إنجازاً موثقاً</span></div></header>' +
    '<nav class="enc-secs" aria-label="أقسام الموسوعة">' + sections.map(s => '<a href="' + s[1] + '">' + s[0] + '</a>').join('') + '</nav>' +
    '<section><div class="sec-h"><h2>البطولات</h2><a href="/encyclopedia/competitions">الكل</a></div><div class="enc-grid">' + (cards || '<p class="muted">جارٍ بناء الأرشيف — تُضاف البطولات تباعاً.</p>') + '</div></section>' +
    (top.results.length ? '<section><div class="sec-h"><h2>الأكثر تتويجاً في الموسوعة</h2><a href="/encyclopedia/records">السجلات</a></div><div class="enc-rank">' + top.results.map((e, i) => '<div><b class="n">' + (i + 1) + '</b>' + teamChip(e) + '<b class="enc-num">' + e.t + '</b><small class="muted">' + lqb(e.t) + '</small></div>').join('') + '</div></section>' : '') +
    (latest.results.length ? '<section><div class="sec-h"><h2>أحدث ما أضيف للأرشيف</h2></div><div class="enc-chips">' + latest.results.map(x => '<a href="/encyclopedia/season/' + hx(x.slug) + '">' + hx(x.name_ar) + ' ' + hx(x.label) + '</a>').join('') + '</div></section>' : '') + srcNote();
  return { title: 'موسوعة AZ SPORT — تاريخ كرة القدم بالعربية', desc: 'موسوعة عربية موثقة لتاريخ كرة القدم: البطولات والمواسم والأبطال وسجل إنجازات الأندية والمنتخبات مع مصادر كل معلومة.', html, index: cnt.s > 0 };
}
async function pageCompList(env) {
  const r = await env.DB.prepare(`SELECT e.*, (SELECT COUNT(*) FROM seasons s WHERE s.competition_id=e.id) ns, (SELECT MIN(y1) FROM seasons s WHERE s.competition_id=e.id) first FROM entities e WHERE kind='competition' ORDER BY ns DESC`).all();
  { const seen = new Set(); r.results = r.results.filter(c => { const k = D(c).key || c.id; if (seen.has(k)) return false; seen.add(k); return true; }); } // بطولة واحدة لكل مفتاح (الأغنى بالنسخ)
  // تجميع حسب الدولة: البطولات الدولية أولاً، ثم الدول بترتيب أولوية بطولاتها، وداخل كل دولة الدوري ثم الكأس ثم السوبر
  const card = c => { const d = D(c); return '<a class="enc-card" href="/encyclopedia/competition/' + hx(c.slug) + '">' + compLogo(c, 48) + '<b>' + hx(nm(c)) + '</b><small>' + hx(TYPE_AR[d.type] || '') + ' · ' + hx(d.scope || '') + '</small><span>' + c.ns + ' نسخة' + (c.first ? ' منذ ' + c.first : '') + '</span></a>'; };
  const meta = k => { const i = ENC_COMPS.findIndex(x => x.key === k); return i < 0 ? { i: 999, pr: 9 } : { i, pr: ENC_COMPS[i].pr }; };
  const G = new Map();
  for (const c of r.results.filter(c => c.ns > 0)) { const d = D(c); const intl = /continental|world|regional/.test(d.type || ''); const g = intl ? 'البطولات الدولية والقارية' : (d.scope || 'بطولات أخرى'); if (!G.has(g)) G.set(g, []); G.get(g).push(c); }
  const rank = L => Math.min(...L.map(c => meta(D(c).key).pr * 1000 + meta(D(c).key).i));
  const groups = [...G.entries()].sort((a, b) => (a[0] === 'البطولات الدولية والقارية' ? -1 : b[0] === 'البطولات الدولية والقارية' ? 1 : rank(a[1]) - rank(b[1])));
  const tord = { league: 0, cup: 1 };
  const nav = '<nav class="enc-chips" aria-label="الدول">' + groups.map(([g], i) => '<a href="#g' + i + '">' + hx(g) + '</a>').join('') + '</nav>';
  const body = groups.map(([g, L], i) => '<section class="enc-group" id="g' + i + '"><h2>' + hx(g) + ' <small>' + L.length + ' بطولات</small></h2><div class="enc-grid">' + L.sort((a, b) => ((tord[D(a).type] ?? 2) - (tord[D(b).type] ?? 2)) || (meta(D(a).key).i - meta(D(b).key).i)).map(card).join('') + '</div></section>').join('');
  const html = crumbs([['موسوعة AZ SPORT', '/encyclopedia'], ['البطولات']]) + '<h1 class="enc-h1">البطولات</h1>' + nav + body + srcNote();
  return { title: 'البطولات — موسوعة AZ SPORT', desc: 'كل البطولات في موسوعة AZ SPORT مع تاريخها ونسخها وأبطالها.', html, index: r.results.length > 0 };
}
// أرشيف ناقص (فحص ساعي 12 ديسمبر): دوري/كأس محلية وثّقنا أبطال أقل من 60% من نسخها منذ التأسيس — لا نعلن «الأكثر تتويجاً» (كأس مصر: 19 نسخة من نحو 100 فظهر الزمالك 7 بدل الأهلي)
function archThin(d, nChamp, firstY, nEd) {
  if (nEd >= 5 && nChamp < nEd * 0.6) return true;   // فحص 25 ديسمبر: كأس السوبر الأفريقي وثّقنا بطل نسخة واحدة من 31 فظهر العنوان «الأكثر تتويجاً (الزمالك 1)» — أي بطولة (قارية أو دولية أيضاً) وثّقنا أقل من 60% من نسخها المسجلة لا نعلن فيها «الأكثر تتويجاً»
  if (!['league', 'cup'].includes(d.type)) return false;
  const y0 = parseInt(String(d.inception || firstY || '').slice(0, 4), 10); if (!y0) return false;
  const span = new Date().getUTCFullYear() - y0;
  return span > 5 && nChamp < span * 0.6;
}
// نبذة البطولة من الحقائق المخزنة فقط
function compIntro(c, d, n, first, top, thin) {
  const parts = [hx(nm(c) + ': ' + (TYPE_AR[d.type] || 'بطولة كرة قدم') + (d.scope ? ' في ' + d.scope : '')) + (d.org ? hx('، والجهة المنظمة ') + orgHtml(d.org, d.key) : '') + hx((d.inception ? '، وانطلقت عام ' + String(d.inception).slice(0, 4) : '') + '.')];
  if (n) parts.push(hx('يضم أرشيف الموسوعة ' + nNus(n) + (first && first.label ? ' منذ ' + first.label : '') + '.'));
  if (thin) parts.push(hx('أرشيف أبطال هذه البطولة غير مكتمل بعد، لذا فالألقاب المعروضة هي الموثقة في الموسوعة فقط وليست الحصيلة التاريخية الكاملة.'));
  else if (top && top[0] && top[0].t > 1) parts.push(hx(nm(top[0]) + ' الأكثر تتويجاً في أرشيف الموسوعة ' + (top[0].t === 2 ? 'بلقبين' : 'بـ' + top[0].t + (top[0].t <= 10 ? ' ألقاب' : ' لقباً')) + (top[1] && top[1].t > 1 ? (top[1].t === top[0].t ? '، ويتساوى معه ' + nm(top[1]) + ' بالعدد نفسه' : '، يليه ' + nm(top[1]) + ' بـ' + top[1].t) : '') + '.'));
  return '<p class="enc-intro">' + parts.join(' ') + '</p>';
}
// تمييز العدد: 1 لقب، 2 لقبان، 3-10 ألقاب، 11+ لقباً
const nNus = n => n == 1 ? 'نسخة واحدة' : n == 2 ? 'نسختان' : n >= 3 && n <= 10 ? n + ' نسخ' : n + ' نسخة';
const lqb = n => (n === 1 ? 'لقب' : n === 2 ? 'لقبان' : n >= 3 && n <= 10 ? 'ألقاب' : 'لقباً');
// الجهة المنظمة بالعربية (الاختصار المخزّن من الأرشيف يُعرض باسمه العربي)؛ وما لا يُعرف يبقى داخل class="ltr"
const ORG_AR = { AFA: 'الاتحاد الأرجنتيني لكرة القدم', AFC: 'الاتحاد الآسيوي لكرة القدم', AGCFF: 'اتحاد كأس الخليج العربي لكرة القدم', BFA: 'الاتحاد البحريني لكرة القدم', CAF: 'الاتحاد الأفريقي لكرة القدم', CBF: 'الاتحاد البرازيلي لكرة القدم', CONMEBOL: 'اتحاد أمريكا الجنوبية لكرة القدم (كونميبول)', DFB: 'الاتحاد الألماني لكرة القدم', DFL: 'رابطة الدوري الألماني', EFA: 'الاتحاد المصري لكرة القدم', FAF: 'الاتحاد الجزائري لكرة القدم', FFF: 'الاتحاد الفرنسي لكرة القدم', 'FIFA / UAFA': 'الاتحاد الدولي لكرة القدم (فيفا) / الاتحاد العربي لكرة القدم', FIFA: 'الاتحاد الدولي لكرة القدم (فيفا)', FIGC: 'الاتحاد الإيطالي لكرة القدم', FMF: 'الاتحاد المكسيكي لكرة القدم', FPF: 'الاتحاد البرتغالي لكرة القدم', FRMF: 'الجامعة الملكية المغربية لكرة القدم', FTF: 'الجامعة التونسية لكرة القدم', HFF: 'الاتحاد اليوناني لكرة القدم', IFA: 'الاتحاد العراقي لكرة القدم', JFA: 'الاتحاد الأردني لكرة القدم', KFA: 'الاتحاد الكويتي لكرة القدم', KNVB: 'الاتحاد الهولندي لكرة القدم', LFA: 'الاتحاد اللبناني لكرة القدم', LFF: 'الاتحاد الليبي لكرة القدم', LFP: 'رابطة كرة القدم المحترفة الفرنسية', 'Lega Serie A': 'رابطة الدوري الإيطالي', 'Liga Portugal': 'رابطة الدوري البرتغالي', MLS: 'رابطة الدوري الأمريكي', OFA: 'الاتحاد العماني لكرة القدم', QFA: 'الاتحاد القطري لكرة القدم', RBFA: 'الاتحاد البلجيكي لكرة القدم', RFEF: 'الاتحاد الإسباني لكرة القدم', RFU: 'الاتحاد الروسي لكرة القدم', SAFF: 'الاتحاد السعودي لكرة القدم', SFA: 'الاتحاد السوري لكرة القدم', SPFL: 'رابطة الدوري الاسكتلندي المحترف', TFF: 'الاتحاد التركي لكرة القدم', 'The Football Association': 'الاتحاد الإنجليزي لكرة القدم', UAEFA: 'الاتحاد الإماراتي لكرة القدم', UAF: 'الاتحاد الأوكراني لكرة القدم', UEFA: 'الاتحاد الأوروبي لكرة القدم (يويفا)', USSF: 'الاتحاد الأمريكي لكرة القدم' };
function orgHtml(o, key) {
  const ar = o === 'SFA' && /^scottish/.test(key || '') ? 'الاتحاد الاسكتلندي لكرة القدم' : ORG_AR[o];
  return ar ? hx(ar) : /[A-Za-z]/.test(o) ? '<span class="ltr">' + hx(o) + '</span>' : hx(o);
}
// إنتاج AZ SPORT الأصلي: خريطة مركزية واحدة (حلقة ← صفحات الموسوعة). from = لحظة النشر الفعلية (نفس شرط صفحة الفيديو)، والبطاقة لا تظهر قبلها.
const ORIGINALS = [
  { href: '/memory-2.html', from: '2026-12-06T13:00:00Z', poster: '/assets/channel/memory/ep02t.jpg', show: 'ذاكرة الكرة', title: 'الحلقة 2: ليلة لوسيل — كيف توقفت سلسلة الأرجنتين؟', meta: 'لوسيل 2022 · 3:46',
    pages: ['competition/fifa-world-cup', 'season/fifa-world-cup-2022', 'national_team/saudi-arabia-men-s-national-football-team', 'national_team/argentina-national-football-team'] },
  { href: '/memory.html', from: null, poster: '/assets/channel/memory/ep01c.jpg', show: 'ذاكرة الكرة', title: 'الحلقة 1: تونس تكتب أول سطر في تاريخ كأس العرب', meta: 'بيروت 1963 · 3:04',
    pages: ['competition/arab-cup', 'season/arab-cup-1963', 'national_team/tunisia-men-s-national-football-team'] }
];
function originalsFor(key) {
  const L = ORIGINALS.filter(o => o.pages.includes(key) && (!o.from || Date.now() >= Date.parse(o.from)));
  return L.map(o => '<a class="enc-orig" href="' + o.href + '"><img src="' + o.poster + '" alt="" width="200" height="113" loading="lazy"><span class="enc-orig-t"><small>من إنتاج AZ SPORT · ' + hx(o.show) + '</small><b>' + hx(o.title) + '</b><small class="muted">' + hx(o.meta) + '</small><span class="enc-orig-b">▶ شاهد الحلقة</span></span></a>').join('');
}
async function pageComp(env, slug) {
  const c = await entityBySlug(env, ['competition'], slug); if (!c) return null;
  const d = D(c);
  const [ss, top] = await Promise.all([
    env.DB.prepare(`SELECT s.*, (SELECT json_group_array(json_object('k',a.kind,'e',a.entity_id,'t',a.trust,'v',a.value)) FROM achievements a WHERE a.season_id=s.id) ach FROM seasons s WHERE s.competition_id=? ORDER BY s.y1 DESC`).bind(c.id).all(),
    env.DB.prepare(`SELECT e.*, COUNT(*) t FROM achievements a JOIN entities e ON e.id=a.entity_id WHERE a.competition_id=? AND a.kind='champion' AND a.trust IN ('confirmed','reliable') GROUP BY e.id ORDER BY t DESC, e.name_ar LIMIT 15`).bind(c.id).all()
  ]);
  const ids = [...new Set(ss.results.flatMap(s => JSON.parse(s.ach || '[]').map(a => a.e)))];
  const E = {}; if (ids.length) (await env.DB.prepare('SELECT * FROM entities WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(ids)).all()).results.forEach(e => { E[e.id] = e; });
  const pick = (s, k) => { const a = JSON.parse(s.ach || '[]').filter(x => x.k === k && x.t !== 'conflict'); return a.length === 1 ? E[a[0].e] : null; };
  const hasThird = ss.results.some(s => pick(s, 'third'));
  const scor = s => JSON.parse(s.ach || '[]').filter(x => x.k === 'top_scorer').map(x => E[x.e] ? teamChip(E[x.e]) + (x.v ? ' <small class="muted">' + hx(x.v) + '</small>' : '') : '').filter(Boolean).join(' ');
  const hasSc = ss.results.some(s => scor(s));
  const done = ss.results.filter(s => s.status === 'complete' || s.status === 'partial').length;
  const first = ss.results.length ? ss.results[ss.results.length - 1] : null;
  // تاريخ تأسيس من Wikidata يناقض الأرشيف نفسه (فحص 19 ديسمبر: كأس السوبر الفرنسي «انطلقت عام 1996» وأول نسخة في الأرشيف 1955 — Wikidata تسجّل تاريخ الاسم الحالي): لا نعرضه
  if (first && d.inception && parseInt(first.y1, 10) < parseInt(String(d.inception).slice(0, 4), 10)) d.inception = null;
  const thin = archThin(d, ss.results.filter(s => pick(s, 'champion')).length, first && first.y1, ss.results.filter(s => stOf(s) !== 'in_progress' && s.status !== 'cancelled').length);
  const facts = [['النوع', TYPE_AR[d.type]], ['النطاق', d.scope], ['الجهة المنظمة', d.org], ['تاريخ التأسيس', d.inception], ['أول نسخة في الأرشيف', first && first.label], ['عدد النسخ المسجلة', ss.results.length], ['حالة الأرشيف', done + ' من ' + nNus(ss.results.length) + ' موثقة الأبطال']].filter(x => x[1]);
  const html = crumbs([['موسوعة AZ SPORT', '/encyclopedia'], ['البطولات', '/encyclopedia/competitions'], [nm(c)]]) +
    '<header class="enc-head">' + compLogo(c, 72) + '<h1 class="enc-h1">' + hx(nm(c)) + '</h1>' + (c.name_en ? '<p class="muted ltr">' + hx(c.name_en) + '</p>' : '') + (d.tifo ? '<a class="btn ghost" href="/competition?tifo=' + d.tifo + '">الموسم الحالي: الترتيب والنتائج</a>' : '') + '</header>' +
    compIntro(c, d, ss.results.length, first, top.results, thin) +
    originalsFor('competition/' + slug) +
    '<dl class="enc-facts">' + facts.map(f => '<div><dt>' + f[0] + '</dt><dd>' + (f[0] === 'الجهة المنظمة' ? orgHtml(f[1], d.key) : hx(f[1])) + '</dd></div>').join('') + '</dl>' +
    (top.results.length ? '<section><h2>' + (thin ? 'الألقاب الموثقة في الأرشيف' : 'الأكثر تتويجاً') + '</h2><div class="enc-rank">' + top.results.map((e, i) => '<div><b class="n">' + (i + 1) + '</b>' + teamChip(e) + '<b class="enc-num">' + e.t + '</b><small class="muted">' + lqb(e.t) + '</small></div>').join('') + '</div></section>' : '') +
    '<section><h2>سجل الأبطال والنسخ</h2><div class="enc-tbl-w"><table class="enc-tbl"><thead><tr><th>الموسم</th><th>البطل</th><th>الوصيف</th>' + (hasThird ? '<th>الثالث</th>' : '') + (hasSc ? '<th>الهدّاف</th>' : '') + '<th>الحالة</th></tr></thead><tbody>' +
    ss.results.map(s => '<tr><td><a href="/encyclopedia/season/' + hx(s.slug) + '">' + hx(s.label) + '</a></td><td>' + teamChip(pick(s, 'champion')) + '</td><td>' + teamChip(pick(s, 'runner_up')) + '</td>' + (hasThird ? '<td>' + teamChip(pick(s, 'third')) + '</td>' : '') + (hasSc ? '<td>' + (scor(s).trim() || '<span class="muted">—</span>') + '</td>' : '') + '<td>' + badge(stOf(s)) + '</td></tr>').join('') +
    '</tbody></table></div></section>' + srcNote('معرّف البطولة في Wikidata موثّق في صفحات المواسم.');
  const desc = `تاريخ ${nm(c)}: ${ss.results.length} نسخة مسجلة${top.results[0] && !thin ? '، والأكثر تتويجاً في أرشيفها ' + nm(top.results[0]) + ' بـ' + top.results[0].t + ' ' + lqb(top.results[0].t) : ''}. سجل الأبطال والوصفاء لكل موسم مع المصادر.`;
  return { title: nm(c) + (thin ? ': قائمة الأبطال وسجل النسخ' : ': قائمة الأبطال والأكثر تتويجاً') + (top.results[0] && !thin ? ' (' + nm(top.results[0]) + ' ' + top.results[0].t + ')' : '') + ' | AZ SPORT', desc, html, index: done > 0, ld: { '@type': 'SportsOrganization', name: nm(c), alternateName: c.name_en, sport: 'كرة القدم' } };
}
async function pageSeason(env, slug) {
  const s = await env.DB.prepare('SELECT s.*, c.slug cslug, c.name_ar cname, c.name_en cen FROM seasons s JOIN entities c ON c.id=s.competition_id WHERE s.slug=?').bind(slug).first(); if (!s) return null;
  const [ach, nb] = await Promise.all([
    env.DB.prepare(`SELECT a.kind,a.trust,a.value,e.* FROM achievements a JOIN entities e ON e.id=a.entity_id WHERE a.season_id=? ORDER BY a.position`).bind(s.id).all(),
    env.DB.prepare(`SELECT slug,label,y1 FROM seasons WHERE competition_id=? AND (y1=(SELECT MAX(y1) FROM seasons WHERE competition_id=? AND y1<?) OR y1=(SELECT MIN(y1) FROM seasons WHERE competition_id=? AND y1>?))`).bind(s.competition_id, s.competition_id, s.y1, s.competition_id, s.y1).all()
  ]);
  const ok = ach.results.filter(a => a.trust !== 'conflict'), pos = k => ok.filter(a => a.kind === k);
  const prev = nb.results.find(x => x.y1 < s.y1), next = nb.results.find(x => x.y1 > s.y1);
  const scorers = ach.results.filter(a => a.kind === 'top_scorer');
  const podium = ['champion', 'runner_up', 'third'].filter(k => pos(k).length === 1).map(k => '<div class="enc-pod p-' + k + '"><small>' + KIND_AR[k] + '</small>' + teamChip(pos(k)[0]) + '<span class="enc-tr">' + TRUST_AR[pos(k)[0].trust] + '</span></div>').join('');
  const srcs = JSON.parse(s.sources || '[]');
  const html = crumbs([['موسوعة AZ SPORT', '/encyclopedia'], [s.cname, '/encyclopedia/competition/' + s.cslug], [s.label]]) +
    '<header class="enc-head"><h1 class="enc-h1">' + hx(s.cname) + ' ' + hx(s.label) + '</h1>' + badge(stOf(s)) + '</header>' +
    (scorers.length ? '<div class="enc-pod p-scorer"><small>الهدّاف</small>' + scorers.map(a => teamChip(a) + (a.value ? ' <b class="enc-num">' + hx(nG(+a.value)) + '</b>' : '')).join('<br>') + '</div>' : '') +
    (podium ? '<div class="enc-podium">' + podium + '</div>' : '<p class="muted enc-empty">' + (stOf(s) === 'in_progress' ? 'هذا الموسم لم يُحسم بعد.' : s.status === 'conflict' ? 'المصادر المتاحة متعارضة حول بطل هذا الموسم، والسجل قيد المراجعة ولا يُعرض كحقيقة مؤكدة.' : 'لا تتوفر بيانات موثقة كافية عن نتيجة هذا الموسم بعد.') + '</p>') +
    originalsFor('season/' + slug) +
    '<nav class="enc-pn">' + (prev ? '<a href="/encyclopedia/season/' + hx(prev.slug) + '">→ ' + hx(prev.label) + '</a>' : '<span></span>') + '<a href="/encyclopedia/competition/' + hx(s.cslug) + '">كل نسخ ' + hx(s.cname) + '</a>' + (next ? '<a href="/encyclopedia/season/' + hx(next.slug) + '">' + hx(next.label) + ' ←</a>' : '<span></span>') + '</nav>' +
    srcNote('مرجع هذا الموسم: ' + srcs.map(x => '<a href="' + hx(x.url) + '" target="_blank" rel="noopener">' + hx(x.title) + '</a>').join('، ') + ' · آخر تحقق: ' + hx((s.checked_at || '').slice(0, 10)) + '.');
  const ch = pos('champion')[0];
  return { title: s.cname + ' ' + s.label + (ch ? ': ' + nm(ch) + ' بطلاً' : '') + ' — موسوعة AZ SPORT', desc: `${s.cname} موسم ${s.label}${ch ? ': البطل ' + nm(ch) : ''}${pos('runner_up')[0] ? '، والوصيف ' + nm(pos('runner_up')[0]) : ''}. التفاصيل والمصادر في موسوعة AZ SPORT.`, html, index: !!ch && s.status !== 'conflict' };
}
// نبذة عربية قصيرة مبنية فقط من الحقائق المخزنة (لا نص مولّد ولا معلومات خارجها)
function intro(e, kind, d, T, total, fed) {
  const n = nm(e), parts = [];
  if (kind === 'club') parts.push(n + ' نادٍ لكرة القدم' + (d.country ? ' من ' + d.country : '') + (d.founded ? '، تأسس عام ' + d.founded : '') + (d.stadium ? '، ويستضيف مبارياته على ' + d.stadium : '') + '.');
  else parts.push((/^منتخب/.test(n) ? n : 'منتخب ' + n) + ' يمثّل ' + (d.country || 'بلاده') + ' في مباريات كرة القدم الدولية' + (fed && fed.q ? '، ويتبع ' + fed.name : '') + '.');
  if (total) { const top = T.slice().sort((a, b) => b.champion.length - a.champion.length)[0];
    parts.push('يملك في أرشيف الموسوعة ' + (total === 1 ? 'لقباً واحداً موثقاً' : total === 2 ? 'لقبين موثقين' : total + (total <= 10 ? ' ألقاب موثقة' : ' لقباً موثقاً')) + (top && top.champion.length > 1 ? '، أكثرها في ' + top.comp + ' (' + top.champion.length + ')' : '') + '.'); }
  return '<p class="enc-intro">' + hx(parts.join(' ')) + '</p>';
}
async function pageTeam(env, kind, slug) {
  const e = await entityBySlug(env, [kind], slug); if (!e) return null;
  const d = D(e), T = await titlesOf(env, e.id);
  const total = T.reduce((a, g) => a + g.champion.length, 0);
  const fed = kind === 'national_team' ? await fedOf(e.wd) : null;
  const facts = [['الاسم بالإنجليزية', e.name_en], ['سنة التأسيس', d.founded], ['الدولة', d.country], ['الملعب', d.stadium], ['الاتحاد', fed && fed.q ? fed.name : null], ['إجمالي الألقاب في الموسوعة', total]].filter(x => x[1]);
  const html = crumbs([['موسوعة AZ SPORT', '/encyclopedia'], [kind === 'club' ? 'الأندية' : 'المنتخبات', kind === 'club' ? '/encyclopedia/clubs' : '/encyclopedia/national-teams'], [nm(e)]]) +
    '<header class="enc-head">' + ((logo(d.tifo) || (kind === 'national_team' && flagOf(e)) || wlogo(d.wlogo)) ? '<img src="' + (logo(d.tifo) || (kind === 'national_team' && flagOf(e)) || wlogo(d.wlogo)) + '" alt="" width="64" height="64" style="object-fit:contain">' : '') + '<h1 class="enc-h1">' + hx(nm(e)) + '</h1>' + (d.tifo ? '<a class="btn ghost" href="/team?tid=' + d.tifo + '&name=' + encodeURIComponent(e.name_en || '') + '">صفحة ' + (kind === 'club' ? 'النادي' : 'المنتخب') + ' الحالية</a>' : '') + '</header>' +
    intro(e, kind, d, T, total, fed) +
    originalsFor(kind + '/' + slug) +
    '<dl class="enc-facts">' + facts.map(f => '<div><dt>' + f[0] + '</dt><dd>' + (f[0] === 'الملعب' && /^Q\d+$/.test(d.stadiumWd || '') ? '<a href="/encyclopedia/stadium/' + d.stadiumWd + '">' + hx(f[1]) + '</a>' : f[0] === 'الاتحاد' ? '<a href="/encyclopedia/federation/' + fed.q + '">' + hx(f[1]) + '</a>' : hx(f[1])) + '</dd></div>').join('') + '</dl>' +
    '<section><h2>سجل الإنجازات</h2>' + (T.length ? T.map(g => '<div class="enc-tg"><h3><a href="/encyclopedia/competition/' + hx(g.slug) + '">' + hx(g.comp) + '</a></h3>' +
      ['champion', 'runner_up', 'third'].filter(k => g[k].length).map(k => '<div class="enc-tr-row"><b>' + KIND_AR[k] + ' (' + g[k].length + ')</b><div class="enc-chips">' + g[k].map(x => '<a href="/encyclopedia/season/' + hx(x.slug) + '">' + hx(x.label) + '</a>').join('') + '</div></div>').join('') + '</div>').join('') : '<p class="muted">لا توجد إنجازات موثقة في البطولات المؤرشفة حالياً.</p>') + '</section>' + (await teamPlayers(env, e.wd)) + srcNote();
  return { title: (kind === 'club' && !/^نادي/.test(nm(e)) ? 'نادي ' : '') + nm(e) + (d.founded ? ': التأسيس ' + d.founded + ' والألقاب' : ': الألقاب') + ' وتاريخ ' + (kind === 'club' ? 'النادي' : 'المنتخب') + ' | AZ SPORT', desc: `${nm(e)}${d.founded ? ' (تأسس ' + d.founded + ')' : ''}: ${total} لقباً موثقاً في البطولات المؤرشفة، مع كل المواسم والمصادر.`, html, index: T.length > 0, ld: { '@type': 'SportsTeam', name: nm(e), alternateName: e.name_en, foundingDate: d.founded || undefined, sport: 'كرة القدم' } };
}
// صفحة الملعب: بيانات Wikidata (الاسم، المدينة، الدولة، السعة، الافتتاح، الأندية المستضيفة)
async function stadiumData(q) {
  const lab = (v, l) => `OPTIONAL{${v} rdfs:label ?${l} FILTER(lang(?${l})="ar")}`;
  const r = await sparql(`SELECT (SAMPLE(?ar) AS ?nar) (SAMPLE(?en) AS ?nen) (SAMPLE(?cityAr) AS ?city) (SAMPLE(?cnAr) AS ?country) (MAX(?cap) AS ?capacity) (MIN(?op) AS ?opened) (SAMPLE(?img) AS ?image) (GROUP_CONCAT(DISTINCT STRAFTER(STR(?o),"entity/");separator="|") AS ?occ) WHERE {
    OPTIONAL{wd:${q} rdfs:label ?ar FILTER(lang(?ar)="ar")} OPTIONAL{wd:${q} rdfs:label ?en FILTER(lang(?en)="en")}
    OPTIONAL{wd:${q} wdt:P131 ?c. ${lab('?c', 'cityAr')}} OPTIONAL{wd:${q} wdt:P17 ?cn. ${lab('?cn', 'cnAr')}}
    OPTIONAL{wd:${q} wdt:P1083 ?cap} OPTIONAL{{wd:${q} wdt:P1619 ?op} UNION {wd:${q} wdt:P571 ?op}} OPTIONAL{wd:${q} wdt:P18 ?img} OPTIONAL{wd:${q} wdt:P466 ?o} }`);
  const b = r[0] || {}, v = k => b[k] && b[k].value;
  if (!v('nar') && !v('nen')) return { name: null };
  return { name: v('nar') || v('nen'), en: v('nen') || '', city: v('city') || '', country: v('country') || '', capacity: v('capacity') ? Math.round(+v('capacity')) : null,
    opened: v('opened') ? v('opened').slice(0, 4).replace(/^\+/, '') : null, image: v('image') ? v('image').replace('http://', 'https://') + '?width=1000' : null, occ: (v('occ') || '').split('|').filter(Boolean).slice(0, 12) };
}
async function pageStadium(env, q) {
  if (!/^Q\d{1,10}$/.test(q)) return null;
  const d = await cached('stad', q, 2592000, () => stadiumData(q), { waitUntil: () => {} }).catch(() => null);
  if (!d || !d.name) return null;
  const occ = d.occ.length ? (await env.DB.prepare(`SELECT * FROM entities WHERE wd IN (${d.occ.map(() => '?').join(',')}) AND deleted_at IS NULL`).bind(...d.occ).all()).results : [];
  const facts = [['الاسم بالإنجليزية', d.en], ['المدينة', d.city], ['الدولة', d.country], ['السعة', d.capacity ? d.capacity.toLocaleString('en-US') + ' متفرج' : null], ['سنة الافتتاح', d.opened]].filter(x => x[1]);
  const html = crumbs([['موسوعة AZ SPORT', '/encyclopedia'], ['الملاعب'], [d.name]]) +
    '<header class="enc-head"><h1 class="enc-h1">' + hx(d.name) + '</h1></header>' +
    (d.image ? '<figure class="enc-fig"><img src="' + hx(d.image) + '" alt="' + hx(d.name) + '" loading="lazy"><figcaption class="muted">صورة: ويكيميديا كومنز</figcaption></figure>' : '') +
    '<dl class="enc-facts">' + facts.map(f => '<div><dt>' + f[0] + '</dt><dd>' + hx(f[1]) + '</dd></div>').join('') + '</dl>' +
    (occ.length ? '<section><h2>الأندية والمنتخبات المستضيفة</h2><div class="enc-chips">' + occ.map(e => '<a href="' + entUrl(e) + '">' + hx(nm(e)) + '</a>').join('') + '</div></section>' : '') +
    srcNote('صفحة هذا الملعب في <a href="https://www.wikidata.org/wiki/' + q + '" target="_blank" rel="noopener">Wikidata</a>.');
  return { title: d.name + (d.city ? ' في ' + d.city : '') + ' — ملاعب موسوعة AZ SPORT', desc: `${d.name}${d.city ? '، ' + d.city : ''}${d.country ? '، ' + d.country : ''}${d.capacity ? '. السعة ' + d.capacity.toLocaleString('en-US') + ' متفرج' : ''}${d.opened ? '، افتُتح عام ' + d.opened : ''}.`, html, index: facts.length >= 2,
    ld: { '@type': 'StadiumOrArena', name: d.name, alternateName: d.en || undefined, maximumAttendeeCapacity: d.capacity || undefined } };
}
// الاتحادات الوطنية: اتحاد المنتخب من Wikidata (المالك/المشغّل/المنظمة الأم)
async function fedOf(wd) {
  if (!/^Q\d+$/.test(wd || '')) return null;
  return cached('fedof2', wd, 2592000, async () => {
    const r = await sparql(`SELECT ?f ?ar ?en WHERE { wd:${wd} wdt:P127|wdt:P137|wdt:P749 ?f. OPTIONAL{?f rdfs:label ?ar FILTER(lang(?ar)="ar")} OPTIONAL{?f rdfs:label ?en FILTER(lang(?en)="en")} } LIMIT 1`);
    const b = r[0]; return b ? { q: b.f.value.split('/').pop(), name: (b.ar || b.en || {}).value || '' } : { q: null };
  }, { waitUntil: () => {} }).catch(() => null);
}
async function fedData(q) {
  const lab = (v, l) => `OPTIONAL{${v} rdfs:label ?${l} FILTER(lang(?${l})="ar")}`;
  const r = await sparql(`SELECT (SAMPLE(?ar) AS ?nar) (SAMPLE(?en) AS ?nen) (MIN(?inc) AS ?founded) (SAMPLE(?hqAr) AS ?hq) (SAMPLE(?cnAr) AS ?country) (SAMPLE(?web) AS ?site) (GROUP_CONCAT(DISTINCT ?memAr;separator="|") AS ?mem) (GROUP_CONCAT(DISTINCT STRAFTER(STR(?nt),"entity/");separator="|") AS ?teams) WHERE {
    OPTIONAL{wd:${q} rdfs:label ?ar FILTER(lang(?ar)="ar")} OPTIONAL{wd:${q} rdfs:label ?en FILTER(lang(?en)="en")}
    OPTIONAL{wd:${q} wdt:P571 ?inc} OPTIONAL{wd:${q} wdt:P159 ?h. ${lab('?h', 'hqAr')}} OPTIONAL{wd:${q} wdt:P17 ?cn. ${lab('?cn', 'cnAr')}}
    OPTIONAL{wd:${q} wdt:P856 ?web} OPTIONAL{wd:${q} wdt:P463 ?m. ${lab('?m', 'memAr')}} OPTIONAL{?nt wdt:P127|wdt:P137|wdt:P749 wd:${q}} }`);
  const b = r[0] || {}, v = k => b[k] && b[k].value;
  if (!v('nar') && !v('nen')) return { name: null };
  return { name: v('nar') || v('nen'), en: v('nen') || '', founded: v('founded') ? v('founded').slice(0, 4).replace(/^\+/, '') : null, hq: v('hq') || '', country: v('country') || '',
    site: /^https?:\/\//.test(v('site') || '') ? v('site') : '', members: (v('mem') || '').split('|').filter(Boolean).slice(0, 6), teams: (v('teams') || '').split('|').filter(Boolean).slice(0, 30) };
}
async function pageFederation(env, q) {
  if (!/^Q\d{1,10}$/.test(q)) return null;
  const d = await cached('fed', q, 2592000, () => fedData(q), { waitUntil: () => {} }).catch(() => null);
  if (!d || !d.name) return null;
  const teams = d.teams.length ? (await env.DB.prepare(`SELECT * FROM entities WHERE wd IN (${d.teams.map(() => '?').join(',')}) AND deleted_at IS NULL`).bind(...d.teams).all()).results : [];
  const facts = [['الاسم بالإنجليزية', d.en], ['سنة التأسيس', d.founded], ['الدولة', d.country], ['المقر', d.hq], ['العضوية', d.members.join('، ')]].filter(x => x[1]);
  const html = crumbs([['موسوعة AZ SPORT', '/encyclopedia'], ['الاتحادات'], [d.name]]) +
    '<header class="enc-head"><h1 class="enc-h1">' + hx(d.name) + '</h1>' + (d.site ? '<a class="btn ghost" href="' + hx(d.site) + '" target="_blank" rel="noopener">الموقع الرسمي</a>' : '') + '</header>' +
    '<dl class="enc-facts">' + facts.map(f => '<div><dt>' + f[0] + '</dt><dd>' + hx(f[1]) + '</dd></div>').join('') + '</dl>' +
    (teams.length ? '<section><h2>المنتخبات التابعة في الموسوعة</h2><div class="enc-chips">' + teams.map(e => '<a href="' + entUrl(e) + '">' + hx(nm(e)) + '</a>').join('') + '</div></section>' : '') +
    srcNote('صفحة هذا الاتحاد في <a href="https://www.wikidata.org/wiki/' + q + '" target="_blank" rel="noopener">Wikidata</a>.');
  return { title: d.name + (d.founded ? ' (تأسس ' + d.founded + ')' : '') + ' — اتحادات موسوعة AZ SPORT', desc: `${d.name}${d.country ? '، ' + d.country : ''}${d.founded ? '. تأسس عام ' + d.founded : ''}${d.members.length ? '، وعضو في ' + d.members.slice(0, 2).join(' و') : ''}.`, html, index: facts.length >= 2,
    ld: { '@type': 'SportsOrganization', name: d.name, alternateName: d.en || undefined, foundingDate: d.founded || undefined, url: d.site || undefined } };
}
async function pagePlayer(env, slug) {
  const e = await entityBySlug(env, ['player'], slug); if (!e) return null;
  const r = await env.DB.prepare(`SELECT a.kind,a.value,s.label,s.slug sslug,s.y1,c.name_ar cname,c.slug cslug FROM achievements a JOIN seasons s ON s.id=a.season_id JOIN entities c ON c.id=a.competition_id WHERE a.entity_id=? AND a.trust IN ('confirmed','reliable') ORDER BY s.y1`).bind(e.id).all();
  const by = {}; r.results.forEach(x => { (by[x.cslug] = by[x.cslug] || { c: x.cname, L: [] }).L.push(x); });
  await plSchema(env); const PB = await playerBlock(env, e);
  const html = crumbs([['موسوعة AZ SPORT', '/encyclopedia'], ['اللاعبون', '/encyclopedia/players'], [nm(e)]]) + '<header class="enc-head"><h1 class="enc-h1">' + hx(nm(e)) + '</h1>' + (e.name_en ? '<span class="muted ltr">' + hx(e.name_en) + '</span>' : '') + '</header>' + PB.html +
    (r.results.length ? '<section><h2>ألقاب الهدّاف في البطولات المؤرشفة</h2>' : '') + Object.entries(by).map(([k, g]) => '<div class="enc-tg"><h3><a href="/encyclopedia/competition/' + hx(k) + '">' + hx(g.c) + '</a></h3><div class="enc-tr-row"><b>' + KIND_AR.top_scorer + ' (' + g.L.length + ')</b><div class="enc-chips">' + g.L.map(x => '<a href="/encyclopedia/season/' + hx(x.sslug) + '">' + hx(x.label) + (x.value ? ' · ' + hx(nG(+x.value)) : '') + '</a>').join('') + '</div></div></div>').join('') + (r.results.length ? '</section>' : '') + srcNote(e.wd ? 'ملف هذا اللاعب في <a href="https://www.wikidata.org/wiki/' + hx(e.wd) + '" target="_blank" rel="noopener">Wikidata</a>.' : '');
  const d = PB.d || {}, f = d.sx === 'f', pos = (d.pos || []).map(q => qText(d, q)).filter(Boolean)[0];
  return { title: nm(e) + (PB.d ? ': ' + (pos ? pos + '، ' : '') + 'المسيرة والإحصائيات والجوائز' : ': الإنجازات وألقاب الهداف عبر مسيرته') + ' | AZ SPORT', desc: PB.d ? `${nm(e)}${d.b ? ' (مواليد ' + d.b.slice(0, 4) + ')' : ''}: ملف ${f ? 'اللاعبة' : 'اللاعب'} في موسوعة AZ SPORT — ${pos ? 'المركز ' + pos + '، ' : ''}المسيرة مع الأندية والمنتخب بالمباريات والأهداف، والجوائز، مع المصادر.` : `${nm(e)}: ${r.results.length} مرة هدّافاً في البطولات المؤرشفة في موسوعة AZ SPORT، مع المواسم وعدد الأهداف.`, html, index: r.results.length > 0 || PB.facts >= 3, ld: { '@type': 'Person', name: nm(e), alternateName: e.name_en || undefined, birthDate: d.b && d.b.length === 10 ? d.b : undefined, jobTitle: f ? 'لاعبة كرة قدم' : 'لاعب كرة قدم' } };
}
async function pageTeamList(env, kind) {
  const r = await env.DB.prepare(`SELECT e.*, SUM(a.kind='champion') t, COUNT(*) n FROM achievements a JOIN entities e ON e.id=a.entity_id WHERE e.kind=? AND a.trust IN ('confirmed','reliable') GROUP BY e.id ORDER BY t DESC, n DESC LIMIT 400`).bind(kind).all();
  const ttl = kind === 'club' ? 'الأندية' : 'المنتخبات';
  const html = crumbs([['موسوعة AZ SPORT', '/encyclopedia'], [ttl]]) + '<h1 class="enc-h1">' + ttl + '</h1><div class="enc-rank">' + r.results.map((e, i) => '<div><b class="n">' + (i + 1) + '</b>' + teamChip(e) + '<b class="enc-num">' + e.t + '</b><small class="muted">' + lqb(e.t) + '</small></div>').join('') + '</div>' + srcNote();
  return { title: ttl + ' وسجل ألقابها — موسوعة AZ SPORT', desc: ttl + ' في موسوعة AZ SPORT مرتبة حسب عدد الألقاب الموثقة.', html, index: r.results.length > 0 };
}
async function pageRecords(env) {
  const r = await env.DB.prepare(`SELECT c.slug cslug, c.name_ar cname, c.data cdata, (SELECT MIN(y1) FROM seasons WHERE competition_id=a.competition_id) fy, e.*, COUNT(*) t FROM achievements a JOIN entities e ON e.id=a.entity_id JOIN entities c ON c.id=a.competition_id WHERE a.kind='champion' AND a.trust IN ('confirmed','reliable') GROUP BY a.competition_id, e.id ORDER BY a.competition_id, t DESC`).all();
  const nCh = {}; for (const x of r.results) nCh[x.cslug] = (nCh[x.cslug] || 0) + x.t;
  const best = {}; for (const x of r.results) { if (archThin(D({ data: x.cdata }), nCh[x.cslug], x.fy)) continue; if (!best[x.cslug] || x.t > best[x.cslug][0].t) best[x.cslug] = [x]; else if (x.t === best[x.cslug][0].t) best[x.cslug].push(x); }
  const html = crumbs([['موسوعة AZ SPORT', '/encyclopedia'], ['السجلات والأرقام القياسية']]) + '<h1 class="enc-h1">السجلات والأرقام القياسية</h1><section><h2>صاحب الرقم القياسي في الألقاب لكل بطولة</h2><div class="enc-tbl-w"><table class="enc-tbl"><thead><tr><th>البطولة</th><th>الأكثر تتويجاً</th><th>الألقاب</th></tr></thead><tbody>' +
    Object.entries(best).map(([k, L]) => '<tr><td><a href="/encyclopedia/competition/' + hx(k) + '">' + hx(L[0].cname) + '</a></td><td>' + L.map(teamChip).join(' ') + '</td><td><b>' + L[0].t + '</b></td></tr>').join('') + '</tbody></table></div><p class="muted">الأرقام محسوبة من النسخ المؤرشفة والموثقة فقط في الموسوعة، وتتحدث تلقائياً مع كل استيراد.</p></section>' + srcNote();
  return { title: 'الأرقام القياسية في البطولات — موسوعة AZ SPORT', desc: 'الأكثر تتويجاً في كل بطولة وفق الأرشيف الموثق لموسوعة AZ SPORT.', html, index: Object.keys(best).length > 0 };
}

export async function encSSR(request, env, url) {
  const parts = url.pathname.replace(/^\/encyclopedia\/?/, '').replace(/\/$/, '').split('/').map(decodeURIComponent);
  const tpl = await env.ASSETS.fetch(new Request(url.origin + '/encyclopedia', request));
  if (!env.DB || tpl.status !== 200) return tpl;
  await encSchema(env);
  let P = null;
  const [a, b] = parts;
  if (!a) P = await pageHub(env);
  else if (a === 'competitions') P = await pageCompList(env);
  else if (a === 'competition' && b) P = await pageComp(env, b);
  else if (a === 'season' && b) P = await pageSeason(env, b);
  else if (a === 'club' && b) P = await pageTeam(env, 'club', b);
  else if (a === 'national-team' && b) P = await pageTeam(env, 'national_team', b);
  else if (a === 'player' && b) P = await pagePlayer(env, b);
  else if (a === 'stadium' && b) P = await pageStadium(env, b);
  else if (a === 'federation' && b) P = await pageFederation(env, b);
  else if (a === 'clubs') P = await pageTeamList(env, 'club');
  else if (a === 'national-teams') P = await pageTeamList(env, 'national_team');
  else if (a === 'records') P = await pageRecords(env);
  else if (a === 'players') P = await pagePlayerList(env, url.searchParams.get('page'));
  else if (a === 'stadiums') P = await pageStadiumList(env);
  else if (a === 'federations') P = await pageFederationList(env);
  const canon = SITE + url.pathname.replace(/\/$/, '');
  if (!P) P = { title: 'الصفحة غير موجودة — موسوعة AZ SPORT', desc: '', html: crumbs([['موسوعة AZ SPORT', '/encyclopedia'], ['غير موجود']]) + '<div class="box" style="padding:28px;text-align:center"><h1 style="font-size:22px">الصفحة غير موجودة في الموسوعة</h1><a class="btn" href="/encyclopedia">العودة للموسوعة</a></div>', index: false, status: 404 };
  const ld = P.ld ? JSON.stringify({ '@context': 'https://schema.org', ...P.ld, url: canon }).replace(/</g, '\\u003c') : '';
  const crumbLd = JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'موسوعة AZ SPORT', item: SITE + '/encyclopedia' }, { '@type': 'ListItem', position: 2, name: P.title.split(' — ')[0], item: canon }] }).replace(/</g, '\\u003c');
  const tags = `<meta name="description" content="${hx(P.desc)}"><link rel="canonical" href="${hx(canon)}">${P.index ? '' : '<meta name="robots" content="noindex, follow">'}<meta property="og:title" content="${hx(P.title)}"><meta property="og:description" content="${hx(P.desc)}"><meta property="og:url" content="${hx(canon)}"><meta property="og:type" content="website"><meta name="twitter:card" content="summary_large_image">${ld ? '<script type="application/ld+json">' + ld + '</script>' : ''}<script type="application/ld+json">${crumbLd}</script>`;
  const out = new HTMLRewriter().on('title', { element(e) { e.setInnerContent(P.title); } }).on('head', { element(e) { e.append(tags, { html: true }); } }).on('#encMain', { element(e) { e.setInnerContent(P.html, { html: true }); } }).transform(tpl);
  const h = new Headers(out.headers); h.set('Cache-Control', 'public, max-age=300'); h.delete('ETag');
  return new Response(out.body, { status: P.status || 200, headers: h });
}

/* ---------- خريطة الموقع ---------- */
export async function encSitemap(env) {
  if (!env.DB) return '';
  try {
    await encSchema(env);
    const U = (p, pr) => `<url><loc>${SITE}/encyclopedia${p}</loc><changefreq>weekly</changefreq><priority>${pr}</priority></url>`;
    const [c, s, t] = await Promise.all([
      env.DB.prepare(`SELECT slug FROM entities e WHERE kind='competition' AND EXISTS (SELECT 1 FROM seasons s WHERE s.competition_id=e.id AND s.status IN ('complete','partial'))`).all(),
      env.DB.prepare(`SELECT s.slug FROM seasons s WHERE s.status IN ('complete','partial') AND EXISTS (SELECT 1 FROM achievements a WHERE a.season_id=s.id AND a.kind='champion' AND a.trust<>'conflict') LIMIT 20000`).all(),   // (س) نفس شرط index في صفحة الموسم: لا موسم بلا بطل في خريطة الموقع (كان 1,210 صفحة noindex في Search Console)
      env.DB.prepare(`SELECT DISTINCT e.slug, e.kind FROM achievements a JOIN entities e ON e.id=a.entity_id WHERE a.trust IN ('confirmed','reliable') LIMIT 10000`).all()]);
    const pl = await env.DB.prepare(`SELECT e.slug FROM player_info i JOIN entities e ON e.id=i.entity_id WHERE i.data IS NOT NULL AND i.data NOT LIKE '{"none"%' AND e.id NOT IN (SELECT entity_id FROM achievements) ORDER BY i.sl DESC LIMIT 15000`).all().catch(() => ({ results: [] }));
    return U('', '0.8') + U('/competitions', '0.6') + U('/clubs', '0.6') + U('/national-teams', '0.6') + U('/records', '0.6') + U('/players', '0.6') + U('/stadiums', '0.5') + U('/federations', '0.5') + pl.results.map(x => U('/player/' + encodeURIComponent(x.slug), '0.5')).join('') + c.results.map(x => U('/competition/' + encodeURIComponent(x.slug), '0.7')).join('') +
      s.results.map(x => U('/season/' + encodeURIComponent(x.slug), '0.5')).join('') + t.results.map(x => U('/' + (x.kind === 'national_team' ? 'national-team' : x.kind) + '/' + encodeURIComponent(x.slug), '0.6')).join('');
  } catch (e) { return ''; }
}

/* ---------- لوحة إدارة الموسوعة ---------- */
export async function encAdmin(request, url, env) {
  if (!env.DB) return json({ error: 'قاعدة الموسوعة غير مربوطة' }, 503);
  await encSchema(env);
  const p = url.pathname.replace('/admin/enc/', ''), b = await request.json().catch(() => ({}));
  if (p === 'status') {
    const [k, jobs, logs, conf, rev, src] = await Promise.all([
      env.DB.prepare(`SELECT (SELECT COUNT(*) FROM entities WHERE kind='competition') competitions, (SELECT COUNT(*) FROM seasons) seasons, (SELECT COUNT(*) FROM entities WHERE kind='club') clubs, (SELECT COUNT(*) FROM entities WHERE kind='national_team') national_teams, (SELECT COUNT(*) FROM achievements) achievements, (SELECT COUNT(*) FROM achievements WHERE trust IN ('confirmed','reliable')) verified, (SELECT COUNT(*) FROM data_review_queue WHERE status='open') review, (SELECT COUNT(*) FROM data_conflicts WHERE status='open') conflicts, (SELECT COUNT(*) FROM data_sources WHERE status='active') sources, (SELECT MAX(finished_at) FROM import_jobs) last_sync`).first(),
      env.DB.prepare('SELECT * FROM import_jobs ORDER BY priority, id').all(),
      env.DB.prepare('SELECT * FROM import_logs ORDER BY id DESC LIMIT 25').all(),
      env.DB.prepare("SELECT * FROM data_conflicts WHERE status='open' ORDER BY id DESC LIMIT 30").all(),
      env.DB.prepare("SELECT * FROM data_review_queue WHERE status='open' ORDER BY id DESC LIMIT 30").all(),
      env.DB.prepare('SELECT * FROM data_sources').all()]);
    return json({ stats: k, jobs: jobs.results.map(j => ({ ...j, name: (ENC_COMPS.find(c => c.key === j.scope) || {}).ar })), logs: logs.results, conflicts: conf.results, review: rev.results, sources: src.results });
  }
  if (p === 'run') return json(await encCron(env, true, b.scope || null));
  if (p === 'refresh') { await env.DB.prepare("UPDATE import_jobs SET status='pending', attempts=0, next_run=? WHERE status IN ('done','failed')").bind(now()).run(); return json({ ok: true }); }
  if (p === 'retry') { await env.DB.prepare("UPDATE import_jobs SET status='pending', attempts=0, next_run=? WHERE status='failed'").bind(now()).run(); return json({ ok: true }); }
  if (p === 'resolve') {
    const tbl = b.table === 'conflict' ? 'data_conflicts' : 'data_review_queue';
    if (!['approved', 'rejected'].includes(b.status) || !/^\d+$/.test(String(b.id))) return json({ error: 'طلب غير صحيح' }, 400);
    await env.DB.prepare(`UPDATE ${tbl} SET status=?, note=?, resolved_at=? WHERE id=?`).bind(b.status, String(b.note || '').slice(0, 300), now(), +b.id).run();
    return json({ ok: true });
  }
  return json({ error: 'غير معروف' }, 404);
}
