import PublishedBuildApp from "@/components/build-studio/PublishedBuildApp";

export default function CustomAppPage({ params }: { params: { projectId: string } }) {
    return <PublishedBuildApp projectId={params.projectId} />;
}
