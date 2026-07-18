import OperationsWorkspace, {
    type OperationsModuleId,
} from "@/components/operations/OperationsWorkspace";

const MODULE_IDS = new Set<OperationsModuleId>([
    "classes",
    "batches",
    "transport",
    "omr",
    "documents",
    "attendance",
    "timetable",
    "tasks",
]);

export default function OperationsModulePage({ params }: { params: { module: string } }) {
    const moduleId = MODULE_IDS.has(params.module as OperationsModuleId)
        ? (params.module as OperationsModuleId)
        : "classes";

    return <OperationsWorkspace initialModule={moduleId} />;
}
