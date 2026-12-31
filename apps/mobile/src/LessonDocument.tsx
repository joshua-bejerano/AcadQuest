import { surfaceRadius } from "../../../packages/shared/design";
import {Loader} from "./Loader";
import { DetailAction, DetailCover } from "./Details";
import { Sheet, usePrompt } from "./Sheet";
import { WebView } from "react-native-webview";
import { useContext, useEffect, useState } from "react";
import { Linking, BackHandler, ScrollView, View } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useIsFocused } from "expo-router";
import {
  FileText,
  FileType2,
  Download,
  ChevronLeft,
  ChevronRight,
  Trash2,
} from "lucide-react-native";
import { useLessonFile } from "../../../packages/shared/useLessonFile";
import { lessonMime } from "../../../packages/shared/documents";
import type { Room } from "../../../packages/shared";
import { api, SessionContext } from "./session";
import { HeaderButton, PageHeader, StickyHeader } from "./Headers";
import { Text } from "../Type";
import { palette as c, s } from "../ui";
import { Button } from "./controls";

import { windowLabel } from "../../../packages/shared/access";
import { lessonAccept } from "../../../packages/shared/documents";
import { withFile } from "../../../packages/shared/uploads";
import { chooseFile } from "./upload";
type Document = { file: string; fileName: string; supplement?: string };
export function LessonDocument({
  room,
  lesson,
  complete,
  refresh,
  busy,
  message,
}: {
  room: Room;
  lesson: Room["lessons"][number];
  refresh?: () => Promise<void>;
  complete?: () => void;
  busy?: boolean;
  message?: string;
}) {
  const [notify, prompt] = usePrompt();
  const [current, select] = useState<number>();
  const [saving, save] = useState(false);
  const path = "files/" + room.id + "/" + lesson.id;
  const docs: Document[] = lesson.format!=="Video"&&lesson.file
    ? [
        { file: lesson.file, fileName: lesson.fileName || "lesson.pdf" },
        ...(lesson.supplements || []).map((x) => ({
          ...x,
          supplement: x.file,
        })),
      ]
    : [];
  async function manage(removeDocument?: string) {
    if (!refresh || saving) return;
    save(true);
    try {
      if (removeDocument)
        await api.call(path, { removeDocument, removeFile: true });
      else {
        const file = await chooseFile(false, lessonAccept);
        if (!file) return;
        await api.call(
          path,
          withFile({ addDocument: true }, file, () => {}),
        );
      }
      await refresh();
    } catch (e) {
      notify("Unable to update materials", (e as Error).message);
    } finally {
      save(false);
    }
  }
  async function share(item: Document) {
    if (saving) return;
    save(true);
    const name = item.fileName;
    const file = new File(
      Paths.cache,
      Date.now() + "-" + name.replace(/[^a-z0-9._-]/gi, "-"),
    );
    try {
      if (!(await Sharing.isAvailableAsync()))
        throw Error("File sharing is unavailable on this device.");
      await File.downloadFileAsync(
        (await api.call(path, { supplement: item.supplement })).url,
        file,
      );
      await Sharing.shareAsync(file.uri, {
        mimeType: /\.docx$/i.test(name) ? lessonMime : "application/pdf",
        dialogTitle: "Save lesson document",
      });
    } catch (e) {
      notify("Download failed", (e as Error).message);
    } finally {
      save(false);
      if (file.exists) file.delete();
    }
  }
  const back = () =>
    router.canGoBack()
      ? router.back()
      : router.replace(complete ? "/classes" : "/instructor/classes");

  const focused = useIsFocused();
  const [raised, raise] = useState(false);
  const reading = current !== undefined && !!docs[current];
  useEffect(() => {
    if (!focused || !reading) return;
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      select(undefined);
      return true;
    });
    return () => listener.remove();
  }, [focused, reading]);
  return (
    <>
      <SafeAreaView
        edges={["left", "right"]}
        style={[
          s.fill,
          { backgroundColor: c.canvas },
          reading && { display: "none" },
        ]}
      >
        <StickyHeader overlay raised={raised}>
          <PageHeader title={raised ? "Lesson" : ""} back={back}>
            {!!docs.length && (
              <HeaderButton
                label={"Download " + docs[0].fileName}
                icon={Download}
                action={() => void share(docs[0])}
              />
            )}
          </PageHeader>
        </StickyHeader>
        <ScrollView
          onScroll={(e) => raise(e.nativeEvent.contentOffset.y > 24)}
          scrollEventThrottle={32}
          contentContainerStyle={[
            s.page,
            { paddingTop: 0, gap: 24, paddingBottom: 40 },
          ]}
        >
          <DetailCover
            title={lesson.title}
            subtitle={[
              room.name,
              lesson.term,
              windowLabel(lesson),
              complete && lesson.done.length ? "Completed" : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          />
          {lesson.format==="Video"&&(lesson.file||lesson.videoUrl)&&<Button label="Play video" onPress={async()=>{
 try{await Linking.openURL(lesson.videoUrl||((await api.call(path,{})).url+"?inline=1"))}catch{notify("Unable to open the video. Try again.")}}}/>}
          {!!lesson.body.trim() && (
            <View style={{ gap: 12 }}>
              {lesson.body.split(/```/).map((part, i) =>
                part.trim() ? (
                  <Text
                    key={i}
                    selectable
                    style={[
                      s.body,
                      { lineHeight: 26 },
                      i % 2 === 1 && {
                        fontFamily: "monospace",
                        backgroundColor: c.surface,
                        padding: 16,
                      },
                    ]}
                  >
                    {part.trim()}
                  </Text>
                ) : null,
              )}
            </View>
          )}
          {!!docs.length&&<View
            style={{
              borderTopWidth: 1,
              borderColor: c.line,
              gap: 12,
              paddingTop: 8,
            }}
          >
            <Text accessibilityRole="header" style={s.heading}>
              Learning materials
            </Text>

            {docs.map((item, i) => {
              const word = /\.docx$/i.test(item.fileName);
              const Icon = word ? FileType2 : FileText;
              return (
                <View
                  key={item.file}
                  style={{
                    gap: 12,
                    paddingVertical: 10,
                    borderBottomWidth: 0.5,
                    borderColor: c.line,
                  }}
                >
                  <View style={s.row}>
                    <View
                      style={{
                        padding: 11,
                        borderRadius: surfaceRadius,
                        backgroundColor: word ? c.wordSurface : c.pdfSurface,
                      }}
                    >
                      <Icon size={22} color={word ? c.wordInk : c.pdfInk} />
                    </View>
                    <View style={[s.fill, { gap: 4 }]}>
                      <Text selectable style={[s.label, { lineHeight: 22 }]}>
                        {item.fileName}
                      </Text>
                      <Text style={s.note}>
                        {word ? "Word document" : "PDF document"}
                      </Text>
                    </View>
                    {refresh && item.supplement && (
                      <HeaderButton
                        icon={Trash2}
                        label={"Remove " + item.fileName}
                        action={() =>
                          notify("Remove document?", item.fileName, [
                            { text: "Cancel" },
                            {
                              text: "Remove",
                              style: "destructive",
                              onPress: () => void manage(item.supplement),
                            },
                          ])
                        }
                      />
                    )}
                  </View>
                  <View style={[s.row, { flexWrap: "wrap" }]}>
                    <Button label="Preview" primary onPress={() => select(i)} />
                    <Button
                      label="Download"
                      icon={Download}
                      disabled={saving}
                      onPress={() => void share(item)}
                    />
                  </View>
                </View>
              );
            })}
            {saving && <Loader color={c.accent} />}
          </View>}
          {!!message && (
            <Text accessibilityRole="alert" style={{ color: c.danger }}>
              {message}
            </Text>
          )}
        </ScrollView>
        {complete && !lesson.done.length ? (
          <DetailAction
            summary={
              room.lessons.filter((x) => x.done.length).length +
              " of " +
              room.lessons.length +
              " complete"
            }
            detail="Lesson progress"
            label="Mark complete"
            disabled={busy}
            onPress={complete}
          />
        ) : refresh && docs.length ? (
          <DetailAction
            summary="Materials"
            detail={docs.length + " attached"}
            label="Add PDF or DOCX"
            disabled={saving}
            onPress={() => void manage()}
          />
        ) : docs.length > 0 ? (
          <DetailAction
            summary="Completed"
            detail={docs[0].fileName}
            label="Preview"
            onPress={() => select(0)}
          />
        ) : null}
      </SafeAreaView>
      {reading && (
        <Reader
          key={docs[current].file}
          room={room.id}
          lesson={lesson.id}
          item={docs[current]}
          index={current}
          count={docs.length}
          select={select}
          saving={saving}
          share={() => share(docs[current])}
        />
      )}
      {prompt && <Sheet {...prompt} />}
    </>
  );
}
function Reader({
  room,
  lesson,
  item,
  index,
  count,
  select,
  saving,
  share,
}: {
  room: string;
  lesson: string;
  item: Document;
  index: number;
  count: number;
  select: (index?: number) => void;
  saving: boolean;
  share: () => Promise<void>;
}) {
  const { appearance } = useContext(SessionContext)!;
  const { url, error, reload } = useLessonFile(
    api.call,
    room,
    lesson,
    item.file,
    appearance,
    item.supplement,
  );
  const [expanded, expand] = useState(false),
    [failed, fail] = useState(false);
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={[s.fill, { backgroundColor: c.canvas }]}
    >
      {(!expanded || failed || error || !url) && (
        <StickyHeader>
          <PageHeader
            back={() => select()}
            title={
              count > 1
                ? index + 1 + " / " + count + " · " + item.fileName
                : item.fileName
            }
          >
            {index > 0 && (
              <HeaderButton
                label="Previous document"
                icon={ChevronLeft}
                action={() => select(index - 1)}
              />
            )}
            {index < count - 1 && (
              <HeaderButton
                label="Next document"
                icon={ChevronRight}
                action={() => select(index + 1)}
              />
            )}
          </PageHeader>
        </StickyHeader>
      )}
      {error || failed ? (
        <View style={[s.fill, { padding: 20, gap: 12 }]}>
          <Text accessibilityRole="alert" style={{ color: c.danger }}>
            {error || "Unable to load the document."}
          </Text>
          <Button
            label="Retry document"
            onPress={() => {
              fail(false);
              reload();
            }}
          />
          {expanded && (
            <Button label="Exit full screen" onPress={() => expand(false)} />
          )}
        </View>
      ) : !url ? (
        <View
          style={[
            s.fill,
            { alignItems: "center", justifyContent: "center", gap: 12 },
          ]}
        >
          <Loader color={c.accent} />
          <Text style={s.note}>Loading lesson document…</Text>
        </View>
      ) : (
        <View style={s.fill}>
          <WebView
            key={url}
            source={{ uri: url }}
            style={[s.fill, { backgroundColor: c.canvas }]}
            startInLoadingState
            renderLoading={() => (
              <View
                style={{
                  position: "absolute",
                  inset: 0,
                  backgroundColor: c.canvas,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 12,
                }}
              >
                <Loader color={c.accent} />
                <Text style={s.note}>Opening document…</Text>
              </View>
            )}
            onContentProcessDidTerminate={() => fail(true)}
            onRenderProcessGone={() => fail(true)}
            allowFileAccess={false}
            setSupportMultipleWindows={false}
            domStorageEnabled={false}
            bounces={false}
            onShouldStartLoadWithRequest={(request) =>
              request.url === url || request.url === "about:blank"
            }
            onError={() => fail(true)}
            onHttpError={() => fail(true)}
            onMessage={({ nativeEvent: { data } }) => {
              if (data === "fullscreen") expand((v) => !v);
              if (data === "download") void share();
              if (data === "retry") reload();
            }}
          />
        </View>
      )}
      {saving && <Text style={s.note}>Preparing download…</Text>}
    </SafeAreaView>
  );
}
