import { Text, View } from '@react-pdf/renderer';
import type { ExerciseView, RoutineCalendar, RoutineDayView } from '../../services/pdfViewModels/planSections';
import type { RoutineLayout } from '../../services/pdfViewModels/routineFit';
import { TEXT_FONT } from '../fonts';
import { fitWord } from '../textFit';
import { COLORS, bold, display, px } from '../theme';

const REST_WIDTH = px(72);
const GAP = px(4);
// The narrow column of a rest day, minus its padding.
const REST_BOX = { width: 60, size: 11.5, minSize: 9, charWidth: 0.5 };

// Rest days are narrow so the training days get the room. A week with no training keeps equal columns.
const columnStyle = (day: RoutineDayView, hasTraining: boolean) =>
  day.exercises.length === 0 && hasTraining ? { width: REST_WIDTH } : { flex: 1 };

const Exercise = ({ exercise, layout }: { exercise: ExerciseView; layout: RoutineLayout }) => {
  const { scale, padding, compact } = layout;
  return (
    <View style={{ paddingVertical: px(padding), borderBottomWidth: 0.75, borderBottomColor: COLORS.rule, fontSize: px(11.5 * scale) }}>
      <Text style={{ ...bold, fontSize: px(13 * scale) }}>{exercise.name}</Text>
      {compact ? null : <Text style={{ color: COLORS.muted }}>{exercise.equipment}</Text>}
      <Text style={display(20 * scale)}>
        {exercise.volume}
        {compact && exercise.equipment ? (
          <Text style={{ fontFamily: TEXT_FONT, fontWeight: 400, fontSize: px(11.5 * scale), color: COLORS.muted }}>
            {`  ${exercise.equipment}`}
          </Text>
        ) : null}
      </Text>
      {exercise.detail ? <Text>{exercise.detail}</Text> : null}
      {exercise.notes ? <Text style={{ color: COLORS.muted }}>{exercise.notes}</Text> : null}
    </View>
  );
};

const RestNote = ({ title }: { title: string }) => {
  const { size, split } = fitWord(title, REST_BOX);
  return (
    <Text hyphenationCallback={split} style={{ color: COLORS.muted, paddingVertical: px(10), fontSize: px(size) }}>
      {title}
    </Text>
  );
};

// The grid is built row by row (first exercise of every day, then the second) so that a long week
// breaks cleanly between exercises and the day headers repeat on the next sheet.
const RoutineSection = ({ routine }: { routine: RoutineCalendar }) => {
  const { days, changes } = routine;
  const rowCount = Math.max(1, ...days.map((day) => day.exercises.length));
  const hasTraining = days.some((day) => day.exercises.length > 0);

  return (
    <View style={{ paddingHorizontal: px(36), fontSize: px(11.5) }}>
      <View>
        <View fixed style={{ flexDirection: 'row', columnGap: GAP }}>
          {days.map((day) => (
            <View
              key={day.label}
              style={{
                ...columnStyle(day, hasTraining),
                minHeight: px(48),
                paddingVertical: px(5),
                paddingHorizontal: px(6),
                backgroundColor: day.exercises.length > 0 ? COLORS.ink : COLORS.muted,
                color: COLORS.white,
              }}
            >
              <Text style={display(day.exercises.length > 0 ? 18 : 15)}>{day.label}</Text>
              {day.exercises.length > 0 && day.title ? <Text style={{ fontSize: px(12) }}>{day.title}</Text> : null}
            </View>
          ))}
        </View>
        {Array.from({ length: rowCount }, (_, row) => (
          <View key={row} wrap={false} style={{ flexDirection: 'row', columnGap: GAP }}>
            {days.map((day) => {
              const exercise = day.exercises[row];
              const rest = day.exercises.length === 0;
              return (
                <View
                  key={day.label}
                  style={{
                    ...columnStyle(day, hasTraining),
                    paddingHorizontal: px(6),
                    ...(rest ? { backgroundColor: COLORS.tint } : {}),
                  }}
                >
                  {rest && row === 0 ? <RestNote title={day.title || 'Descanso'} /> : null}
                  {exercise ? <Exercise exercise={exercise} layout={routine} /> : null}
                </View>
              );
            })}
          </View>
        ))}
      </View>
      {changes.length > 0 ? (
        <View style={{ marginTop: px(18), paddingTop: px(10), borderTopWidth: 1.5, borderTopColor: COLORS.ink, fontSize: px(13) }}>
          <Text style={{ ...bold, marginBottom: px(4) }}>Cambios en fechas específicas</Text>
          {changes.map((change) => (
            <Text key={change.when}>
              {change.when}: {change.summary}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
};

export { RoutineSection };
