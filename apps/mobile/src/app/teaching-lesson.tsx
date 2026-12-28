import { router, useLocalSearchParams } from "expo-router";
import { useContext, useEffect, useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, SessionContext } from "../session";
import type { Room } from "../../../../packages/shared";
import { LessonDocument } from "../LessonDocument";
import { PageHeader } from "../Headers";
import { s, Skeleton } from "../../ui";
import { Text } from "../../Type";
import { Button } from "../controls";

export default function TeachingLesson() {
  const { teachingRevision } = useContext(SessionContext)!;
  const { roomId, item } = useLocalSearchParams<{
    roomId: string;
    item: string;
  }>();
  const [room, setRoom] = useState<Room>(),
    [attempt, retry] = useState(0),
    [error, fail] = useState("");
  useEffect(() => {
    let live = true;
    fail("");
    setRoom(undefined);
    void api
      .rooms()
      .then((rooms) => {
        if (!live) return;
        const r = rooms.find((x) => x.id === roomId);
        if (!r?.lessons.some((l) => l.id === item))
          fail("This lesson is unavailable.");
        else setRoom(r);
      })
      .catch((e) => {
        if (live) fail(e.message);
      });
    return () => {
      live = false;
    };
  }, [roomId, item, attempt]);
  const lesson = room?.lessons.find((l) => l.id === item);
  if (room && lesson)
    return (
      <LessonDocument
        room={room}
        lesson={lesson}
        refresh={async () => {
          teachingRevision.current++;
          const updated = (await api.rooms()).find((r) => r.id === roomId);
          if (!updated?.lessons.some((lesson) => lesson.id === item)) {
            fail("This lesson is unavailable.");
            setRoom(undefined);
            return;
          }
          setRoom(updated);
        }}
      />
    );
  return (
    <SafeAreaView edges={["top", "left", "right"]} style={s.fill}>
      <View style={s.page}>
        <PageHeader
          title="Lesson"
          back={() =>
            router.canGoBack()
              ? router.back()
              : router.replace("/instructor/classes")
          }
        />
        {error ? (
          <>
            <Text accessibilityRole="alert">{error}</Text>
            <Button label="Retry" onPress={() => retry((x) => x + 1)} />
          </>
        ) : (
          <Skeleton />
        )}
      </View>
    </SafeAreaView>
  );
}
