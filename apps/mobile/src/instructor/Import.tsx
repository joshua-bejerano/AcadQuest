import { Sheet, usePrompt } from "../Sheet";
import { Text } from "../../Type";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { chooseFile, shareTemplate } from "../upload";
import { track } from "../../../../packages/shared/uploads";
import { api } from "../session";
import { Card, Button, Options, type Run } from "../controls";
import { type Draft, type Preview } from "../../../../packages/shared/teaching";
import { s, palette as c } from "../../ui";
export function Import({
  draft,
  run,
  changed,
  refresh,
}: {
  draft: Draft;
  run: Run;
  changed: boolean;
  refresh: () => Promise<void>;
}) {
  const [notify, prompt] = usePrompt();
  const [progress, update] = useState(0);
  const [visible, open] = useState(false);
  const [loading, wait] = useState(false);
  const [error, say] = useState("");
  const perform = (fn: () => Promise<unknown>) =>
    run(async () => {
      wait(true);
      say("");
      try {
        await fn();
      } catch (e) {
        say((e as Error).message);
      } finally {
        wait(false);
      }
    });
  const [mode, set] = useState("Append"),
    [result, show] = useState<Preview>(),
    [file, name] = useState("");
  const path = "assessments/" + draft.id + "/import/";
  function dismiss() {
    if (loading) return;
    open(false);
    show(undefined);
    name("");
    set("Append");
    say("");
  }
  const confirm = () =>
    perform(async () => {
      await api.call(path + "confirm", {
        token: result?.token,
        replace: mode === "Replace",
      });
      show(undefined);
      await refresh();
      open(false);
    });
  return (
    <>
      <Button label="Import Questions" onPress={() => open(true)} />
      <Sheet
        visible={visible}
        prompt={prompt}
        title="Import Questions"
        busy={loading}
        close={dismiss}
      >
        {loading && (
          <Text style={s.note}>
            {progress ? "Uploading · " + progress + "%" : "Working…"}
          </Text>
        )}
        {!!error && (
          <Text accessibilityRole="alert" style={{ color: c.danger }}>
            {error}
          </Text>
        )}
        <View pointerEvents={loading ? "none" : "auto"}>
          <Card title="Excel workbook">
            <Text style={s.note}>
              Use Questions for MCQ or TRUE_FALSE. One point per question, up to
              100 questions and 5 MB.
            </Text>
            <Button
              label="Download Excel Template"
              onPress={() =>
                perform(() =>
                  shareTemplate(
                    "assessments/import/template",
                    "Cogni_Question_Import_Template.xlsx",
                  ),
                )
              }
            />
            {changed || !draft.version ? (
              <Text style={s.note}>
                Save the draft before uploading a workbook.
              </Text>
            ) : (
              <>
                <Options
                  items={["Append", "Replace"]}
                  value={mode}
                  set={(x) => {
                    set(x);
                    show(undefined);
                  }}
                />
                <Button
                  label="Upload Excel File"
                  onPress={() =>
                    perform(async () => {
                      show(undefined);
                      const f = await chooseFile(false, ".xlsx", 5);
                      if (!f) return;
                      name(f.name);
                      const form = new FormData();
                      form.append("file", f.data, f.name);
                      form.append("version", String(draft.version));
                      form.append("mode", mode.toLowerCase());
                      show(
                        await api.call(path + "preview", track(form, update)),
                      );
                    })
                  }
                />
                {result && (
                  <>
                    <Text style={s.label}>
                      {file} · {result.total} detected
                    </Text>
                    <Text style={s.note}>
                      {result.valid} valid · {result.total - result.valid}{" "}
                      invalid · {result.points} potential points
                    </Text>
                    <Text>
                      {result.mcq} multiple choice · {result.tf} true or false
                    </Text>
                    <ScrollView nestedScrollEnabled style={{ maxHeight: 260 }}>
                      {result.errors.map((x) => (
                        <Text key={x} style={{ color: c.danger }}>
                          {x}
                        </Text>
                      ))}
                      {result.rows.map((r) => (
                        <Text
                          key={r.row}
                          style={{
                            paddingVertical: 8,
                            color: r.errors.length ? c.danger : c.ink,
                          }}
                        >
                          Row {r.row} · {r.question.prompt} ·{" "}
                          {r.question.choices.join(" / ")} · Answer{" "}
                          {r.question.choices[r.question.key]}{" "}
                          {r.errors.join(" ")}
                        </Text>
                      ))}
                    </ScrollView>
                    <Button label="Cancel" onPress={() => show(undefined)} />
                    <Button
                      label="Confirm Import"
                      primary
                      disabled={!result.token}
                      onPress={() =>
                        mode === "Replace"
                          ? notify("Replace all questions?", undefined, [
                              { text: "Cancel" },
                              {
                                text: "Replace",
                                style: "destructive",
                                onPress: confirm,
                              },
                            ])
                          : confirm()
                      }
                    />
                  </>
                )}
              </>
            )}
          </Card>
        </View>
      </Sheet>
    </>
  );
}
