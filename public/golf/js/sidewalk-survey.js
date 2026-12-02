/** The mapped centreline and width for one side of a road, when surveyed. */
export function surveyedSidewalk(road, side) {
  const survey = road.sidewalkSurvey?.[side];
  if (!survey || !(survey.width >= 0.7 && survey.width <= 4) || !Number.isFinite(survey.width)
    || !Array.isArray(survey.pts) || survey.pts.length < 2
    || !survey.pts.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))) return null;
  return survey;
}
