// How bleached each block of street is: 0 fresh black binder, 1 as pale as concrete. Most asphalt in town is old and
// tan-grey, about two thirds as bright as a concrete walk; only a few streets were laid new. Measured on the public
// orthophoto and calibrated on 463 street photos of 2025-26 that show the roadway beside a sunlit lawn or a walk.
// Numbers only, no picture data. On concrete the tone is its age: 1 is map-cracked all over.
// Entries are the way id as a base-36 step from the one before and one base-32 digit per block in course order
// ('-' unknown; a single digit holds for the whole street).
const TABLE = `
b1z9y_R a_S-- 7_D 9_HHQHHH 2_R 6_-NN--GM 1_R 1_L 3_LKK 8_RFQQR-Q------PPQQQ v_QG 1i_NOPQQ k_A w_--D g_Q 1k_A 2x_R 8_D 1k_N j_D
1g_FEDD---RRHHOOHOGRSSTT 4o_PPK e_D 1e_N 2_N f_Q 3_-Q 1h_P g_-NNO 6_Q f_Q g_Q e_QQQQQQQQPOO 5_R 2_JDDQ--L 1_IHH 3_P a_PPO 4_Q 17_DPP 2_D u_N 3_E
b_--NNH a_Q 6_L 5_D a_LLKK 7_S 2_R 1_---M 1_P e_P 9_O r_O 3_F 2_O 1_PJ g_-RR 1_O 3_Q d_F j_GGGFFF 2_TTTTT---TT 1_S 1_MLKKLMNO i_PPJPP 1_FGG 9_D l_-P
5_N 8_PPQQ y_H z_HSSSS 1_Q u_HHIPI 2_JOO 1_P 2_GOFF t_D 2_C 4_RRRRRRQQQK 1_Q e_G 4_-QJNIIIIQPPOPP 6_T 1_E f_V 1_V 2_RIQ b_Q 4_--RRRR--- 3_F
1_HIJJJJJ-- 1c_SS-SS 9_-ME 3_KLL a_FFFE 3_G 9_8 2_H c_Q j_M h_P e_E c_Q 6_G e_RR--IIHHHHQQQKK 4_R 2_HHIIKNPQQQQQQ 7_KKLQPPQQ 3_NNONNNNNN s_G 1_R 2_R
d_P i_LLQQQQ b_KQL 6_C d_N q_R 6_V 1_D f_N 4_M q_G 3_Q 3_PPQ--PP y_L w_P 7_QQQHH 1_P 1_L 1_L 2_MMSQQ 1_---M 4_FGGHG 2_G 6_T a_T 2_MMMMNO 1_PNKIIJ 6_Q
1_P l_IILQQ9 1_QKKJJ 2_33PP 1_D 1_R a_Q 1_E c_E 7_G 7_Q i_FFGGG 1_P 1_00RDRR 1_P b_E a_OON i_R 7_JIGGGHHH 4_Q 9_K g_QQRQOMNO 3_LLMM 2_Q 1_QQP
16_FEEEKJIHIJKGGFEEEEFEEEEFFE 1_KKJO 3_F 1_OPQ d_LMNOOGLL 4_T 1_L 1_PPOOO o_M e_----KOHHHH c_Q 3_Q t_O 5_-IIIIIIIHH--PPJ 3_PPPPMNNNQ d_D 3_Q 2_R 8_S
1_OOPPPOON 1_J 9_JJJJJIIH 3_NMKJ b_G h_I 1_F 2_KD 2_GGNG i_QQIIRF--Q m_N k_Q g_R 2_O 2_E c_PQP a_4 7_PQQR b_P 1_F 2_O 1_DDEEE 1_M 7_L w_P-- 6_Q 3_K
4_Q v_Q-- 1e_E-----M 2_HHIIJLMTTMSST-SSSS 6_M v_GP 7_Q cn986_M 19r2ak_N 15_IIIIIHHII 19_-LMM 3g_A 4m_-AK 24_N fj7cy_LKJOOOOPOPPQ 14_JIIQQ xi70y_N
2_HHKKIIJI lri_CHHHHGGHHHHHHGGGHHS--GGFDCCC 1_-----S 2_D h1x_F e_JJIIJKK 29g1_D 1x3vgi_S 17vl2j_F 1_Q 1_M 1_M 1_Q 2_HHQ b2mvr_IIIJK 2_CK 1_B 2_B 2_G
17032z_O 15wxsc_H wy_NNG 1_J 1_F 1_G 2_E 1_I 125_J v5_JJJKLMNIIIIJJJJJ 2_NML 1_2 1_EEEDDDDDEFH 1_D 1_D 3_DDDDDDDDDDDDDDDDDDDDDDDDEEEEFF 2_D 1_FFFFEE
2ny_O 2_QQPPO 1_HHHHHHIIJJ---------------Q 1_S-- 1_S vp_R---RRRR 1_FGHHHGGHHHHGGGG 1_MHGGHIIHHGGGO 2_PPQQ 1_M 1_IIIIIJJJIJK 1_HHGFFHGHGGGGGG 1_E 1_E
1_FGIJIHH 1_R 1_FFG 1_F 56_Q 1_K 1_JJIIII 1_Q 1_E 1_NNHHH 1_Q 4vtjvb_IIIIIIHGFF 1_P 1_I 1_OII 1_KQQQ 2_IIHHHHGHHHHI 1_HHGG 1_D 1_PPQQQQ
1_PPOONNNDDK-HHPPPPPO 3_D 1_H 2_III-RR 3_FFFFFFFFM 1_MNPP- 1_FFFFE 1_I-- 1_I 2mdz_Q slg_ONML 5hitwu_Q b8_Q ax_P 8kx56_GGGFF 1_O zvx12_L 1_N 1y5793_L
1_K 1_I 1_J 1k9iq3_J 1_O bn344_C 1_I qnlm1_I 1_I hk_J d2dk_Q 1_Q 1_J mo3p9x_H`;

// Streets laid with red Missouri stone, and how red (photos 3974, 5336, 4637, 5060, 5249, 5292, 4574, 5029, 4723, 4970, 5108, 1549).
const RED = new Map([[18570528, 1], [18569633, 0.8], [18569482, 0.6], [18570081, 0.5], [18570006, 0.5], [18569503, 0.4], [18568186, 0.35],
  [18569484, 0.5], [18569869, 0.4], [18570404, 0.4], [18569624, 0.4], [199023550, 0.4], [845498155, 0.4],
  // 27 December, photos 6430 and 6226 (Polk Street), 6047, 6027, 6097, 6048, 6196: the colour of the sunlit roadway measured
  [550186383, 0.35], [550186573, 0.35], [550186574, 0.35], [550186575, 0.35], [18570113, 0.4], [18569870, 0.4], [845498166, 0.35], [18570127, 0.35], [845498174, 0.3],
  // photos 6072 to 6077 (Country Club Drive), 6250 to 6254 (South Woodrow Street), 6292 and 6293 (Industrial Road)
  [199179427, 0.25], [18569305, 0.25], [18570535, 0.2]]);
/** 0..1: how red the stone in this street's asphalt is. */
export const roadRed = (road) => RED.get(road?.id) ?? 0;

/** The block's tone, 0..1, or null for one nobody measured. */
export const roadTone = (road) => (Number.isFinite(road?.tone) ? Math.min(1, Math.max(0, road.tone)) : null);

/** Give every measured block of `roads` its tone. Returns a new array; unmeasured roads and ones with a tone are reused. */
export function toneRoads(roads, table = TABLE) {
  const tones = new Map(), seen = new Map();
  let id = 0;
  for (const [, step, digits] of table.matchAll(/([0-9a-z]+)_([-0-9A-V]+)/g)) tones.set(id += parseInt(step, 36), digits);
  return roads.map((road) => {
    const digits = tones.get(road.id), block = seen.get(road.id) ?? 0;
    seen.set(road.id, block + 1);
    const digit = digits?.length === 1 ? digits : digits?.[block];
    if (!digit || digit === '-' || Number.isFinite(road.tone)) return road;
    return { ...road, tone: parseInt(digit, 32) / 31 };
  });
}
