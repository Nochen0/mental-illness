import { AppText } from "./AppText";
import { QueueClock } from "./QueueClock";
import { Radar } from "./Radar";

export function QueueStatus({ title }: { title: string }) {
  return (
    <>
      <Radar />
      <AppText variant="title">In queue</AppText>
      <AppText variant="dim">{title}</AppText>
      <QueueClock />
    </>
  );
}
