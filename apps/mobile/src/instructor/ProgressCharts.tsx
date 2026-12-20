import { displayTime } from "../../../../packages/shared/access";
import { useState } from "react";
import { Pressable, View } from "react-native";
import Svg, { Line, Polyline, Circle } from "react-native-svg";
import type { Dashboard } from "../../../../packages/shared/teaching";
import { Text } from "../../Type";
import { s, palette as c } from "../../ui";
import { Card, Button } from "../controls";

function Performance({ trend }: { trend: Dashboard["trend"] }) {
  const [point, select] = useState<number>();
  const [width, measure] = useState(0);
  const rows = trend.slice(-12);
  const index = Math.min(point ?? rows.length - 1, rows.length - 1);
  const item = rows[index];
  if (!item)
    return (
      <Text style={s.note}>
        Completed attempts will appear here once students submit an assessment.
      </Text>
    );
  const x = (i: number) =>
    rows.length === 1 ? 150 : 10 + (i * 280) / (rows.length - 1);
  const y = (score: number) => 108 - score;
  return (
    <>
      <Text style={s.note}>
        Latest {rows.length} assessment averages · 0–100%
      </Text>
      <Pressable
        accessibilityRole="adjustable"
        accessibilityLabel="Assessment averages"
        accessibilityValue={{ text: item.title + " " + item.average + "%" }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) =>
          select(
            Math.max(
              0,
              Math.min(
                rows.length - 1,
                index + (e.nativeEvent.actionName === "increment" ? 1 : -1),
              ),
            ),
          )
        }
        onLayout={(e) => measure(e.nativeEvent.layout.width)}
        onPress={(e) => {
          const px = e.nativeEvent.locationX;
          if (width)
            select(
              Math.max(
                0,
                Math.min(
                  rows.length - 1,
                  Math.round(
                    (((px / width) * 300 - 10) / 280) * (rows.length - 1),
                  ),
                ),
              ),
            );
        }}
      >
        <Svg
          pointerEvents="none"
          width="100%"
          height={120}
          viewBox="0 0 300 120"
          preserveAspectRatio="none"
        >
          {[0, 50, 100].map((n) => (
            <Line key={n} x1={0} x2={300} y1={y(n)} y2={y(n)} stroke={c.line} />
          ))}
          {rows.length > 1 && (
            <Polyline
              points={rows.map((r, i) => x(i) + "," + y(r.average)).join(" ")}
              fill="none"
              stroke={c.accent}
              strokeWidth={2}
            />
          )}
          {rows.map((r, i) => (
            <Circle
              key={i}
              cx={x(i)}
              cy={y(r.average)}
              r={i === index ? 5 : 3}
              fill={i === index ? c.primary : c.paper}
              stroke={c.primary}
            />
          ))}
        </Svg>
      </Pressable>
      <Text>
        {item.title} · {item.average}%
      </Text>
      <Text style={s.note}>
        {displayTime(item.time)} · Tap the chart to inspect a result
      </Text>
    </>
  );
}
export function ProgressCharts({ data: d }: { data: Dashboard }) {
  const max = Math.max(1, ...d.distribution);
  const total = d.submissions.reduce((a, b) => a + b, 0);
  const colors = [c.accent, c.strong, c.warning, c.ink];
  const [more, expand] = useState(false);
  return (
    <>
      <Card title="Assessment performance">
        <Performance trend={d.trend} />
      </Card>
      <Card title="Activity submissions">
        {total ? (
          <>
            <View
              style={{
                flexDirection: "row",
                height: 12,
                borderRadius: 6,
                overflow: "hidden",
              }}
            >
              {d.submissions.map((n, i) =>
                n ? (
                  <View
                    key={i}
                    style={{ flex: n, backgroundColor: colors[i] }}
                  />
                ) : null,
              )}
            </View>
            {["On time", "Pending", "Late", "Missing"].map((v, i) => (
              <View key={v} style={s.row}>
                <View
                  style={{
                    height: 8,
                    width: 8,
                    borderRadius: 4,
                    backgroundColor: colors[i],
                  }}
                />
                <Text style={s.fill}>{v}</Text>
                <Text style={s.label}>{d.submissions[i]}</Text>
              </View>
            ))}
          </>
        ) : (
          <Text style={s.note}>Assign an activity to track submissions.</Text>
        )}
      </Card>
      <Button
        label={
          more
            ? "Hide score and merit details"
            : "Score distribution, engagement and merits"
        }
        onPress={() => expand(!more)}
      />
      {more && (
        <>
          <Card title="Score distribution">
            {["Below 60%", "60–69%", "70–79%", "80–89%", "90–100%"].map(
              (v, i) => (
                <View key={v} style={s.row}>
                  <Text style={[s.note, { width: 80 }]}>{v}</Text>
                  <View
                    style={{
                      flex: 1,
                      backgroundColor: c.surface,
                      borderRadius: 4,
                    }}
                  >
                    <View
                      style={{
                        height: 10,
                        borderRadius: 4,
                        width: `${(100 * d.distribution[i]) / max}%`,
                        backgroundColor: c.accent,
                      }}
                    />
                  </View>
                  <Text>{d.distribution[i]}</Text>
                </View>
              ),
            )}
          </Card>
          <Card title="Participation">
            {d.engagement.map((e) => (
              <Text key={e.name}>
                {e.name} · {e.rate === null ? "No records" : e.rate + "%"}
              </Text>
            ))}
          </Card>
          <Card title="Classroom merits">
            <Text>
              {d.earned} earned · {d.redeemed} redeemed to date
            </Text>
            <Text>
              {d.available} available · {d.claims} pending requests
            </Text>
          </Card>
        </>
      )}
    </>
  );
}
