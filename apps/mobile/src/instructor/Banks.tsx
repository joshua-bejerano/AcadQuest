import { useDockInset } from "../GlassDock";
import { useNavigationGuard } from "../../navigation";
import { useIsFocused } from "expo-router";
import { SearchBar, SearchSurface } from "../Search";
import { Sheet, usePrompt } from "../Sheet";
import React, { useState } from "react";
import {
  Modal,
  BackHandler,
  ScrollView,
  View,
  Platform,
  KeyboardAvoidingView,
  Pressable,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CheckCircle2, Circle } from "lucide-react-native";
import { PageHeader, StickyHeader } from "../Headers";
import { Text } from "../../Type";
import { Art, s, palette as c, Skeleton } from "../../ui";
import { Button, Input, Card, Options } from "../controls";
import { api } from "../session";
import { chooseFile, shareTemplate } from "../upload";
import { useBanks } from "../../../../packages/shared/useBanks";
import {
  emptyQuestion,
  questionIssue,
  removeChoice,
  changeType,
  formats,
  formatNames,
  kinds,
  kindLabel,
  type StoredQuestion,
} from "../../../../packages/shared/banks";
import type { Question } from "../../../../packages/shared";

type Props = { prior?: Question[]; onPick?: (qs: Question[]) => void };
export function Banks(props: Props) {
  const [visible, show] = useState(false);
  return (
    <>
      <Button
        label={props.onPick ? "Add from question banks" : "Question Banks"}
        onPress={() => show(true)}
      />
      {visible && <Workspace {...props} close={() => show(false)} />}
    </>
  );
}
export function Workspace({
  prior,
  onPick,
  close,
  inline = false,
}: Props & { close: () => void; inline?: boolean }) {
  const dock = useDockInset();
  const [notify, prompt] = usePrompt();
  const insets = useSafeAreaInsets();
  const b = useBanks(
    api.call,
    prior,
    onPick
      ? (questions) => {
          onPick(questions);
          close();
        }
      : undefined,
  );
  const { banks, pick, active, selected, bank, busy, preview } = b;
  const [screen, open] = useState(""),
    [name, rename] = useState(""),
    [file, attach] = useState(""),
    [dest, to] = useState("");
  const [q, edit] = useState(emptyQuestion),
    [expanded, expand] = useState("");
  const patch = (v: Partial<StoredQuestion>) => edit({ ...q, ...v });
  const scroll = React.useRef<React.ComponentRef<typeof ScrollView>>(null);
  React.useEffect(() => {
    if (b.error) scroll.current?.scrollTo({ y: 0 });
  }, [b.error]);
  function start(title: string, item = emptyQuestion()) {
    open(title);
    edit(item);
    b.review(undefined);
    attach("");
    b.warn("");
    rename(title === "Rename bank" ? bank?.name || "" : "");
  }
  function leave(next: () => void) {
    if (busy) return;
    if (!screen || screen === "Import questions" || screen === "Move questions")
      return next();
    notify("Discard unsaved edits?", undefined, [
      { text: "Keep editing" },
      { text: "Discard", style: "destructive", onPress: next },
    ]);
  }
  function back() {
    leave(screen ? () => start("") : close);
  }
  useNavigationGuard(
    inline && (screen || busy)
      ? (next) =>
          leave(() => {
            start("");
            next();
          })
      : undefined,
  );
  const focused = useIsFocused();
  React.useEffect(() => {
    if (!inline || !focused) return;
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => listener.remove();
  }, [focused, inline, screen, busy, close]);
  const submit = (op: string, body: object) =>
    b.mutate(op, body, () => start(""));
  function destroy(all: boolean) {
    notify(
      all
        ? "Delete " + bank?.name + "?"
        : "Delete " + selected.length + " selected questions?",
      "Published assessments keep their copies.",
      [
        { text: "Cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () =>
            b.mutate(all ? "delete" : "remove", {
              ids: selected,
              version: bank?.version,
            }),
        },
      ],
    );
  }
  const row = [s.row, { flexWrap: "wrap" as const }];
  const option = (label: string, checked: boolean, press: () => void) => (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      style={[s.row, { minHeight: 44 }]}
      onPress={press}
    >
      {checked ? <CheckCircle2 color={c.accent} /> : <Circle color={c.muted} />}
      <Text style={[s.body, s.fill]}>{label}</Text>
    </Pressable>
  );
  const importer = (
    <Card title="Import up to 100 questions">
      <Text style={s.note}>
        Aiken (.txt), Moodle XML or Excel (.xlsx) · 5 MB maximum. Download a
        template to get started.
      </Text>
      <View style={row}>
        {formats.map((ext) => (
          <Button
            key={ext}
            label={formatNames[ext] + " template"}
            onPress={() =>
              b.run(() =>
                shareTemplate(
                  "banks/template/" + ext,
                  "AcadQuest-Questions." + ext,
                ),
              )
            }
          />
        ))}
      </View>
      {!!file && <Text>{file}</Text>}
      <Button
        label={file ? "Replace file" : "Browse files"}
        onPress={async () => {
          try {
            const f = await chooseFile(false, ".txt,.xml,.xlsx", 5);
            if (!f) return;
            attach(f.name);
            const form = new FormData();
            form.append("file", f.data, f.name);
            await b.upload(form);
          } catch (e) {
            b.warn((e as Error).message);
          }
        }}
      />
      {preview && (
        <>
          <Text style={s.label}>
            {preview.valid} of {preview.total} valid · {preview.mcq} multiple
            choice · {preview.tf} true or false
          </Text>
          {preview.errors.map((e) => (
            <Text key={e} style={{ color: c.danger }}>
              {e}
            </Text>
          ))}
          {preview.rows.map((r) => (
            <View key={r.row} style={{ gap: 4 }}>
              <Text>
                {r.row}. {r.question.prompt}
              </Text>
              <Text style={s.note}>{r.question.choices.join(" / ")}</Text>
              <Text>
                Answer · {r.question.choices[r.question.key] || "Missing"}
              </Text>
              {r.errors.map((e) => (
                <Text key={e} style={{ color: c.danger }}>
                  {e}
                </Text>
              ))}
            </View>
          ))}
          <Button
            primary
            disabled={!preview.token}
            label="Confirm import"
            onPress={() => submit("confirm", { token: preview.token })}
          />
        </>
      )}
    </Card>
  );
  const content = (
    <>
      <KeyboardAvoidingView
        enabled={!inline}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{
          flex: 1,
          backgroundColor: c.paper,
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
      >
        <SearchSurface>
          <StickyHeader>
            <PageHeader title={screen || "Question Banks"} back={back} />
            {!screen && bank && (
              <SearchBar
                placeholder="Search questions or topics"
                source={b.suggestions}
                select={(item) => {
                  expand(item.id);
                  b.focusQuestion(item);
                  scroll.current?.scrollTo({ y: 0 });
                }}
              />
            )}
          </StickyHeader>
          {busy && (
            <Text style={[s.note, { padding: 12 }]}>
              {b.progress ? "Uploading · " + b.progress + "%" : "Working…"}
            </Text>
          )}
          <ScrollView
            pointerEvents={busy ? "none" : "auto"}
            keyboardShouldPersistTaps="handled"
            ref={scroll}
            key={screen}
            contentContainerStyle={[
              s.page,
              {
                paddingTop: 16,
                paddingBottom: inline ? dock + 24 : insets.bottom + 24,
                gap: 16,
              },
            ]}
          >
            {!screen && bank && (
              <>
                {b.q && (
                  <Button
                    label="All questions"
                    onPress={() => b.focusQuestion()}
                  />
                )}
                <Options
                  items={["All types", ...kinds.map((k) => kindLabel[k])]}
                  value={b.type ? kindLabel[b.type] : "All types"}
                  set={(x) =>
                    b.filter(kinds.find((k) => kindLabel[k] === x) || "")
                  }
                />
                <View style={row}>
                  <Text style={[s.note, s.fill]}>
                    {b.total} {b.total === 1 ? "question" : "questions"} · Page{" "}
                    {b.page}
                  </Text>
                  <Button
                    label={"Question " + (b.dir === "asc" ? "↑" : "↓")}
                    onPress={() => b.order("prompt")}
                  />
                </View>
              </>
            )}
            {!!b.error && (
              <>
                <Text accessibilityRole="alert" style={{ color: c.danger }}>
                  {b.error}
                </Text>
                {!screen && <Button label="Retry" onPress={b.retry} />}
              </>
            )}
            {!screen && !!b.message && <Text style={s.note}>{b.message}</Text>}
            {screen === "Import questions" ? (
              importer
            ) : screen === "Move questions" ? (
              <>
                {banks
                  .filter((x) => x !== bank)
                  .map((x) => (
                    <View key={x.id}>
                      {option(x.name, dest === x.id, () => to(x.id))}
                    </View>
                  ))}
                <Button
                  primary
                  disabled={!dest}
                  label="Move questions"
                  onPress={() =>
                    submit("move", {
                      version: bank?.version,
                      to: dest,
                      ids: selected,
                    })
                  }
                />
              </>
            ) : screen.endsWith("bank") ? (
              <>
                <Input label="Bank name" value={name} set={rename} />
                <Button
                  primary
                  label="Save bank"
                  disabled={!name.trim()}
                  onPress={() =>
                    submit("banks", {
                      name,
                      ...(screen === "Rename bank"
                        ? { id: bank?.id, version: bank?.version }
                        : {}),
                    })
                  }
                />
              </>
            ) : screen ? (
              <Card title={bank?.name || ""}>
                <Options
                  items={kinds.map((k) => kindLabel[k])}
                  value={kindLabel[q.type]}
                  set={(v) =>
                    edit(
                      changeType(q, v === kindLabel.MCQ ? "MCQ" : "TRUE_FALSE"),
                    )
                  }
                />
                <Input
                  label="Topic (optional)"
                  value={q.topic}
                  set={(topic) => patch({ topic })}
                />
                <Input
                  label="Question"
                  multi
                  value={q.prompt}
                  set={(prompt) => patch({ prompt })}
                />
                {q.type === "MCQ" &&
                  q.choices.map((v, i) => (
                    <View key={i} style={{ gap: 8 }}>
                      <Input
                        label={"Choice " + (i + 1)}
                        value={v}
                        set={(x) =>
                          patch({
                            choices: q.choices.map((a, j) => (i === j ? x : a)),
                          })
                        }
                      />
                      {q.choices.length > 2 && (
                        <Button
                          label={"Remove choice " + (i + 1)}
                          onPress={() => edit(removeChoice(q, i))}
                        />
                      )}
                    </View>
                  ))}
                {q.type === "MCQ" && q.choices.length < 10 && (
                  <Button
                    label="Add choice"
                    onPress={() => patch({ choices: [...q.choices, ""] })}
                  />
                )}
                <Text style={s.note}>Correct answer</Text>
                <Options
                  items={
                    q.type === "MCQ"
                      ? q.choices.map((_, i) => String(i + 1))
                      : q.choices
                  }
                  value={
                    q.type === "MCQ" ? String(q.key + 1) : q.choices[q.key]
                  }
                  set={(x) =>
                    patch({
                      key: q.type === "MCQ" ? +x - 1 : q.choices.indexOf(x),
                    })
                  }
                />
                {option("Tie-breaker", q.tie, () => patch({ tie: !q.tie }))}
                <Button
                  primary
                  label="Save question"
                  onPress={() => {
                    const error = questionIssue(q, q.type);
                    if (error) return b.warn(error);
                    void submit("question", q);
                  }}
                />
              </Card>
            ) : (
              <>
                {!banks.length && !b.loading && !b.error && (
                  <View
                    style={{
                      alignItems: "center",
                      gap: 12,
                      paddingVertical: 20,
                    }}
                  >
                    <Art name="books" size={96} />
                    <Text style={s.heading}>No question banks yet</Text>
                  </View>
                )}
                {banks.length > 0 && (
                  <View>
                    {banks.map((x) => (
                      <View key={x.id}>
                        {option(
                          x.name + " (" + x.count + ")",
                          active.includes(x.id),
                          () => b.toggleBank(x.id),
                        )}
                      </View>
                    ))}
                  </View>
                )}
                {!pick && (
                  <View style={banks.length ? row : undefined}>
                    <Button
                      primary={!banks.length}
                      label="New bank"
                      onPress={() => start("New bank")}
                    />
                    {bank && (
                      <>
                        <Button
                          label="Rename"
                          onPress={() => start("Rename bank")}
                        />
                        <Button
                          label="Delete bank"
                          onPress={() => destroy(true)}
                        />
                      </>
                    )}
                  </View>
                )}
                {!bank && !b.loading && (
                  <Text style={s.note}>
                    {banks.length
                      ? "Choose a bank to browse questions."
                      : pick
                        ? "Create a bank in Assessments first."
                        : "Group questions by subject and reuse them in quizzes or exams."}
                  </Text>
                )}
                {bank && (
                  <>
                    {pick ? (
                      <Card title="Additional random questions">
                        <Text style={s.note}>
                          Excludes existing and manually selected questions.
                          Limit of 100 per assessment.
                        </Text>
                        <View style={s.row}>
                          <View style={s.fill}>
                            <Input
                              numeric
                              label="Multiple choice"
                              value={b.mcq}
                              set={b.setMcq}
                            />
                          </View>
                          <View style={s.fill}>
                            <Input
                              numeric
                              label="True or false"
                              value={b.tf}
                              set={b.setTf}
                            />
                          </View>
                        </View>
                      </Card>
                    ) : (
                      <View style={row}>
                        <Button
                          primary
                          label="Add question"
                          onPress={() => start("New question")}
                        />
                        <Button
                          label="Import questions"
                          onPress={() => start("Import questions")}
                        />
                      </View>
                    )}
                    {selected.length > 0 && (
                      <View style={row}>
                        <Button
                          label={"Clear " + selected.length + " selected"}
                          onPress={() => b.select([])}
                        />
                        {!pick && (
                          <>
                            <Button
                              label="Delete selected"
                              onPress={() => destroy(false)}
                            />
                            {banks.length > 1 && (
                              <Button
                                label="Move selected"
                                onPress={() => {
                                  to("");
                                  start("Move questions");
                                }}
                              />
                            )}
                          </>
                        )}
                      </View>
                    )}
                    {b.loading ? (
                      <Skeleton inline />
                    ) : !b.rows.length ? (
                      <Text style={s.note}>
                        {b.q || b.type
                          ? "No matching questions."
                          : "This bank is empty."}
                      </Text>
                    ) : (
                      b.rows.map((x) => (
                        <View
                          key={x.id}
                          style={{
                            gap: 8,
                            borderBottomWidth: 0.5,
                            borderColor: c.line,
                            paddingBottom: 12,
                          }}
                        >
                          {option(x.prompt, selected.includes(x.id), () =>
                            b.toggle(x.id),
                          )}
                          <Text style={s.note}>
                            {[
                              kindLabel[x.type],
                              x.topic,
                              pick && banks.find((y) => y.id === x.bank)?.name,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </Text>
                          {expanded === x.id &&
                            x.choices.map((v, i) => (
                              <Text key={i}>
                                {i === x.key ? "✓ " : "• "}
                                {v}
                              </Text>
                            ))}
                          <View style={row}>
                            <Button
                              label={
                                expanded === x.id
                                  ? "Hide choices"
                                  : "Show choices"
                              }
                              onPress={() =>
                                expand(expanded === x.id ? "" : x.id)
                              }
                            />
                            {!pick && (
                              <Button
                                label="Edit"
                                onPress={() => start("Edit question", x)}
                              />
                            )}
                          </View>
                        </View>
                      ))
                    )}
                    {b.total > 10 && (
                      <View style={row}>
                        <Button
                          disabled={b.page <= 1}
                          label="Previous"
                          onPress={() => b.move(b.page - 1)}
                        />
                        <Button
                          disabled={b.page * 10 >= b.total}
                          label="Next"
                          onPress={() => b.move(b.page + 1)}
                        />
                      </View>
                    )}
                  </>
                )}
              </>
            )}
          </ScrollView>
          {pick && !!bank && (
            <View style={{ padding: 16, paddingBottom: insets.bottom + 12 }}>
              <Button
                primary
                disabled={busy}
                label={"Add to assessment · " + selected.length + " manual"}
                onPress={b.add}
              />
            </View>
          )}
        </SearchSurface>
      </KeyboardAvoidingView>
      {prompt && <Sheet {...prompt} />}
    </>
  );
  return inline ? (
    content
  ) : (
    <Modal visible animationType="slide" onRequestClose={back}>
      {content}
    </Modal>
  );
}
