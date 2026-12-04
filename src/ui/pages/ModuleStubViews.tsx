import React from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { HSK_3_0_SPEC } from "@domain/syllabus/examSpecs";
import type { HskLevel } from "@domain/schemas";
import { Badge, Button, Card, PageHeader } from "@ui/components/Primitives";

export const ModuleScaffoldPage: React.FC<{
  title: string;
  subtitle: string;
  milestoneTag: string;
  capabilities: string[];
}> = ({ title, subtitle, milestoneTag, capabilities }) => (
  <div className="space-y-4">
    <PageHeader
      title={title}
      subtitle={subtitle}
      actions={<Badge tone="neutral">{milestoneTag}</Badge>}
    />
    <Card>
      <h2 className="text-sm font-semibold text-[var(--text-primary)]">Chức năng của phân hệ này</h2>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-[var(--text-secondary)]">
        {capabilities.map((cap) => (
          <li key={cap}>{cap}</li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/">
          <Button variant="secondary" size="sm">
            Quay về Bảng điều khiển <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </div>
    </Card>
  </div>
);

export const HskAcademyPlaceholder: React.FC = () => {
  const { level } = useParams();
  const numeric = Number(level);
  const hskLevel: HskLevel =
    numeric >= 1 && numeric <= 6 ? (numeric as HskLevel) : 1;
  const spec = HSK_3_0_SPEC.levels[hskLevel];

  return (
    <div className="space-y-4">
      <PageHeader
        title={`Học viện HSK ${hskLevel}`}
        subtitle={`Theo chuẩn HSK 3.0 (11/2025): ${spec.cumulativeVocab} từ tích lũy, ${spec.cumulativeRecognitionChars} chữ nhận diện, ${spec.cumulativeWritingChars} chữ viết tay.`}
        actions={<Badge tone="jade">HSK 3.0</Badge>}
      />
      <Card>
        <p className="text-sm text-[var(--text-secondary)]">{spec.computerVsPaperNotesVi}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <p className="text-xs text-[var(--text-muted)]">Từ vựng mới / tích lũy</p>
            <p className="mt-1 text-lg font-bold">
              +{spec.newVocab} / {spec.cumulativeVocab}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <p className="text-xs text-[var(--text-muted)]">Chữ nhận diện</p>
            <p className="mt-1 text-lg font-bold">
              +{spec.newRecognitionChars} / {spec.cumulativeRecognitionChars}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <p className="text-xs text-[var(--text-muted)]">Chữ viết tay</p>
            <p className="mt-1 text-lg font-bold">
              +{spec.newWritingChars} / {spec.cumulativeWritingChars}
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
};
