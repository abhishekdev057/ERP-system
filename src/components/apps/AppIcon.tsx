import type { LucideIcon } from "lucide-react";
import {
    BookOpen,
    Boxes,
    Bus,
    CalendarCheck2,
    CalendarDays,
    ClipboardCheck,
    Cpu,
    Facebook,
    FileSearch,
    FileStack,
    Globe,
    GraduationCap,
    Headphones,
    Images,
    Instagram,
    MessageSquare,
    MonitorPlay,
    Presentation,
    ScanLine,
    Send,
    Sparkles,
    Stamp,
    UserRoundCog,
    Users,
    Video,
    Youtube,
    UploadCloud,
} from "lucide-react";

const APP_ICONS: Record<string, LucideIcon> = {
    "pdf-to-pdf": FileSearch,
    slides: Presentation,
    "documents-media": FileStack,
    library: BookOpen,
    classes: GraduationCap,
    "omr-evaluation": ScanLine,
    students: GraduationCap,
    members: Users,
    "media-studio": Sparkles,
    "media-gallery": Images,
    "media-scheduler": CalendarDays,
    watermark: Stamp,
    youtube: Youtube,
    "appx-uploader": UploadCloud,
    "youtube-comments": MessageSquare,
    "youtube-polls": ClipboardCheck,
    whatsapp: MessageSquare,
    telegram: Send,
    instagram: Instagram,
    facebook: Facebook,
    x: Send,
    whiteboard: Presentation,
    attendance: CalendarCheck2,
    transport: Bus,
    "task-followups": ClipboardCheck,
    timetable: CalendarDays,
    // Planned apps (system admin enables these per organization from Admin > Institutes)
    "teacher-app": UserRoundCog,
    "school-app": Users,
    "streaming-recording": Video,
    "smart-board-app": MonitorPlay,
    "call-analysis": Headphones,
    "blackbox-omr-scanner": ScanLine,
    "physical-ai-robotics": Cpu,
    "institute-website": Globe,
};

export function getAppIcon(appId: string): LucideIcon {
    return APP_ICONS[appId] || Boxes;
}

export function AppIcon({
    appId,
    className,
}: {
    appId: string;
    className?: string;
}) {
    const Icon = getAppIcon(appId);
    return <Icon className={className} aria-hidden="true" />;
}
