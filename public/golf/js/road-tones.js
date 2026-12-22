// How bleached each asphalt street is: 0 fresh black binder, 1 pale and dry. One number per mapped street, the
// median brightness of its lanes on the public orthophoto against the other streets of the same flight; streets
// repaved since then follow the 2026 street photos. No picture data.
// Rows are the way id as a base-36 step from the one before, then the tone in 31 parts as one capital base-32 digit.
const TABLE = `
b1z9y_Q h_6 9_C 2_O 6_D 1_J 1_N 3_E 8_F v_7 1i_L k_6 w_6 g_N 1k_6 2x_K 8_6 1k_G j_6 1g_G 4o_J e_6 1e_O 2_I f_N 3_U
1h_M g_I 6_S f_O g_R e_I 5_K 2_D 1_7 3_L a_O 4_O 17_M 2_6 u_I 3_8 b_J a_O 6_G 5_6 a_N 7_M 2_8 1_L 1_L e_K 9_K e_L d_I
3_6 2_I 1_A g_P 1_K 3_T a_K 3_6 4_N f_6 2_R 1_J 1_G i_K 1_6 9_J 3_H g_M 2_M 5_P 8_N y_8 d_N m_J 1_Q u_D 2_I 1_I 2_6
t_8 2_6 4_L 1_P e_8 4_F 6_R 1_6 i_E b_Q 4_O 1g_M c_C a_6 3_6 9_7 2_8 c_P j_H h_M e_6 c_R 6_6 e_B 4_I 2_I 7_G 3_I s_6
1_D 2_K d_K i_M 1_I a_J 6_6 d_H q_G 7_6 f_I 4_G 6_M b_P 9_6 3_N 1_M 2_L y_L w_L 7_E 1_K 1_N 1_J 2_D 1_G 4_9 8_R a_O
2_G 1_E 6_P 1_M l_K 1_D 2_L 1_6 b_P 1_6 c_9 7_N 7_P i_8 1_L 1_I 1_M b_6 a_K p_8 4_P 9_D g_K 3_G 2_N 1_M 16_8 1_A 3_6
1_L d_E 4_O 1_G 1_P o_I e_A c_N 3_Q q_I 3_J 5_B 3_I d_6 3_M 2_L 8_N 1_J 1_B 9_8 3_D b_6 b_K 6_6 1_6 2_6 2_7 i_F m_H
k_O g_B 2_8 2_7 c_N a_6 7_S b_L 1_6 2_K 1_6 1_H 7_F w_M 6_U 3_F 4_P v_S 1e_I 2_J 6_H c_R j_C 7_L cn986_M 19r2ak_O 15_F
19_G 3g_6 4m_G 24_O fj7cy_J 14_G xi70y_J 2_D lri_9 1_L 2_8 h1x_6 e_D 29g1_6 1x3vgi_O 17vl2j_6 1_P 1_E 1_F 1_Q 2_G
b2mvr_H 2_H 1_6 2_6 2_C 17032z_J 15wxsc_D wy_J 1_I 1_A 1_D 2_A 1_F 125_H v5_I 2_O 1_5 1_E 1_D 1_D 3_B 2_8 1_A 2ny_K
1_P 1_M 1_H 1_N 1_K vo_L 1_L 1_9 1_A 1_F 1_N 1_H 1_9 1_8 1_B 1_9 1_6 1_P 1_8 1_9 56_R 1_E 1_8 1_P 1_P 1_9 1_O 4vtjvb_B
1_L 1_A 1_H 1_O 1_Q 1_A 1_A 1_6 1_N 1_F 3_6 1_6 1_L 1_I 3_6 1_I 1_6 1_B 1_6 2mdz_O slg_H 5hitwu_U b8_O ax_N 5kch_Q 2_S
8fcsn_9 1_J zvx12_K 1_N 1y5793_K 1_I 1_G 1_H 1k9iq3_F 1_K bn344_6 1_D qnlm1_G 1_G hk_C d2dk_Q 1_P 1_G mo3p9x_6`;

// Streets laid with red Missouri stone, and how red: the photos (3974, 582, 5249, 1549) and the orthophoto agree.
const RED = new Map([[18570528, 1], [18570004, 0.8], [18569489, 0.4], [18569808, 0.4], [199023550, 0.4]]);
/** 0..1: how red the stone in this street's asphalt is. */
export const roadRed = (road) => RED.get(road?.id) ?? 0;

let tones = null;

/** The street's tone, or null for one the table does not know. */
export function roadTone(road) {
  if (Number.isFinite(road?.tone)) return Math.min(1, Math.max(0, road.tone));
  if (!tones) {
    tones = new Map();
    let id = 0;
    for (const [, step, digit] of TABLE.replaceAll('\n', '').matchAll(/([0-9a-z]+)_([0-9A-V])/g)) tones.set(id += parseInt(step, 36), parseInt(digit, 32) / 31);
  }
  return tones.get(road?.id) ?? null;
}
