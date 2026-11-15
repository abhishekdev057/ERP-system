"use client";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  ArrowUpRight,
  Filter,
  GraduationCap,
  IndianRupee,
  LoaderCircle,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  User,
  UserCircle2,
  Users,
  X,
} from "lucide-react";
import {
  AddressLookupInput,
  type AddressSuggestion,
} from "@/components/ui/AddressLookupInput";
import {
  computeStudentFeeSummary,
  STUDENT_FEE_AUDIT_TYPES,
  validateStudentFeeEntry,
  type StudentFeeAuditType,
} from "@/lib/student-fees";
import { ModuleHeader } from "@/components/ui/ModuleHeader";
import { WorkflowBridge } from "@/components/ui/WorkflowBridge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SafeImage } from "@/components/ui/SafeImage";
import { fetchUploadWithRetry } from "@/lib/client-upload";
import {
  OrganizationAssetPicker,
  type OrganizationAsset,
} from "@/components/media/OrganizationAssetPicker";

type Student = {
  id: string;
  studentCode: string | null;
  name: string;
  guardianName: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  phone: string | null;
  parentPhone: string | null;
  email: string | null;
  addressLine: string | null;
  pinCode: string | null;
  aadhaarOrIdNumber: string | null;
  idProofUrl: string | null;
  photoUrl: string | null;
  galleryImageUrls: string[];
  admissionDate: string | null;
  courseEnrolled: string | null;
  batchId: string | null;
  totalFees: number | null;
  status: "LEAD" | "ACTIVE" | "ALUMNI" | "DROPOUT";
  leadConfidence: "COLD" | "WARM" | "HOT" | null;
  tags: string[];
  location: string | null;
  classLevel: string | null;
  academicClassId: string | null;
  academicBatchId: string | null;
  academicClass?: {
    id: string;
    name: string;
    code: string | null;
    status: string;
  } | null;
  academicBatch?: {
    id: string;
    name: string;
    code: string | null;
    status: string;
    classId: string;
  } | null;
  createdAt: string;
  conversations?: Conversation[];
  feeAudits?: FeeAudit[];
  assignedUser?: {
    id: string;
    name: string | null;
    image: string | null;
    designation: string | null;
  } | null;
};

type FeeAudit = {
  id: string;
  type: StudentFeeAuditType;
  amount: number | null;
  note: string | null;
  effectiveDate: string;
  createdAt: string;
  member?: { name: string | null; designation: string | null } | null;
};

type Conversation = {
  id: string;
  remark: string;
  channel: "WHATSAPP" | "PHONE" | "EMAIL" | "IN_PERSON" | "OTHER";
  date: string;
  member?: { name: string; designation: string | null };
};

type StudentDraft = {
  studentCode: string;
  name: string;
  guardianName: string;
  dateOfBirth: string;
  gender: string;
  phone: string;
  parentPhone: string;
  email: string;
  addressLine: string;
  pinCode: string;
  aadhaarOrIdNumber: string;
  idProofUrl: string;
  photoUrl: string;
  admissionDate: string;
  courseEnrolled: string;
  batchId: string;
  totalFees: string;
  location: string;
  classLevel: string;
  academicClassId: string;
  academicBatchId: string;
  tags: string;
};

type LeadForm = {
  studentCode: string;
  name: string;
  guardianName: string;
  dateOfBirth: string;
  gender: string;
  phone: string;
  parentPhone: string;
  email: string;
  addressLine: string;
  pinCode: string;
  aadhaarOrIdNumber: string;
  idProofUrl: string;
  photoUrl: string;
  admissionDate: string;
  courseEnrolled: string;
  batchId: string;
  totalFees: string;
  location: string;
  classLevel: string;
  academicClassId: string;
  academicBatchId: string;
  tags: string;
};

type FeeAuditDraft = {
  type: StudentFeeAuditType;
  amount: string;
  note: string;
  effectiveDate: string;
};

type AcademicOption = {
  id: string;
  name: string;
  code: string | null;
  status: string;
  studentCount: number;
  batches: Array<{
    id: string;
    classId: string;
    name: string;
    code: string | null;
    status: string;
    capacity: number | null;
    studentCount: number;
  }>;
};

const STATUS_OPTIONS = ["ALL", "LEAD", "ACTIVE", "ALUMNI", "DROPOUT"] as const;
const CONFIDENCE_OPTIONS = ["COLD", "WARM", "HOT"] as const;

function createEmptyLeadForm(): LeadForm {
  return {
    studentCode: "",
    name: "",
    guardianName: "",
    dateOfBirth: "",
    gender: "",
    phone: "",
    parentPhone: "",
    email: "",
    addressLine: "",
    pinCode: "",
    aadhaarOrIdNumber: "",
    idProofUrl: "",
    photoUrl: "",
    admissionDate: "",
    courseEnrolled: "",
    batchId: "",
    totalFees: "",
    location: "",
    classLevel: "",
    academicClassId: "",
    academicBatchId: "",
    tags: "",
  };
}

function buildStudentDraft(student: Student | null): StudentDraft {
  return {
    studentCode: student?.studentCode || "",
    name: student?.name || "",
    guardianName: student?.guardianName || "",
    dateOfBirth: student?.dateOfBirth ? student.dateOfBirth.slice(0, 10) : "",
    gender: student?.gender || "",
    phone: student?.phone || "",
    parentPhone: student?.parentPhone || "",
    email: student?.email || "",
    addressLine: student?.addressLine || "",
    pinCode: student?.pinCode || "",
    aadhaarOrIdNumber: student?.aadhaarOrIdNumber || "",
    idProofUrl: student?.idProofUrl || "",
    photoUrl: student?.photoUrl || "",
    admissionDate: student?.admissionDate
      ? student.admissionDate.slice(0, 10)
      : "",
    courseEnrolled: student?.courseEnrolled || "",
    batchId: student?.batchId || "",
    totalFees:
      typeof student?.totalFees === "number" ? String(student.totalFees) : "",
    location: student?.location || "",
    classLevel: student?.classLevel || "",
    academicClassId:
      student?.academicClassId || student?.academicClass?.id || "",
    academicBatchId:
      student?.academicBatchId || student?.academicBatch?.id || "",
    tags: Array.isArray(student?.tags) ? student!.tags.join(", ") : "",
  };
}

function createEmptyFeeAuditDraft(): FeeAuditDraft {
  return {
    type: "PAYMENT",
    amount: "",
    note: "",
    effectiveDate: "",
  };
}

function statusTone(
  status: Student["status"],
  confidence: Student["leadConfidence"],
) {
  if (status === "ACTIVE")
    return "bg-emerald-100 text-emerald-700 border-emerald-200";
  if (status === "ALUMNI")
    return "bg-marigold-100 text-marigold-700 border-marigold-200";
  if (status === "DROPOUT") return "bg-rose-100 text-rose-700 border-rose-200";
  if (confidence === "HOT") return "bg-rose-100 text-rose-700 border-rose-200";
  if (confidence === "WARM")
    return "bg-amber-100 text-amber-700 border-amber-200";
  return "bg-slate-100 text-slate-700 border-slate-200";
}

function formatDateTime(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatCurrency(amount: number | null | undefined) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

function SkeletonCard() {
  return (
    <div className="rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm">
      <div className="h-4 w-28 animate-pulse rounded-full bg-slate-200" />
      <div className="mt-3 h-6 w-3/4 animate-pulse rounded-full bg-slate-200" />
      <div className="mt-2 h-4 w-1/2 animate-pulse rounded-full bg-slate-100" />
    </div>
  );
}

function SectionTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-400">
        {eyebrow}
      </p>
      <h4 className="mt-1 text-base font-semibold text-slate-950">{title}</h4>
    </div>
  );
}

export function StudentsWorkspace() {
  const [students, setStudents] = useState<Student[]>([]);
  const [academicOptions, setAcademicOptions] = useState<AcademicOption[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [studentDraft, setStudentDraft] = useState<StudentDraft>(
    buildStudentDraft(null),
  );
  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  // Below xl the three panes don't fit side by side; this picks which one shows.
  const [mobilePane, setMobilePane] = useState<"list" | "profile" | "summary">("list");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<(typeof STATUS_OPTIONS)[number]>("ALL");
  const [remarkText, setRemarkText] = useState("");
  const [remarkChannel, setRemarkChannel] = useState("PHONE");
  const [savingProfile, setSavingProfile] = useState(false);
  const [sendingRemark, setSendingRemark] = useState(false);
  const [isAddLeadModalOpen, setIsAddLeadModalOpen] = useState(false);
  const [leadForm, setLeadForm] = useState<LeadForm>(createEmptyLeadForm());
  const [leadPhotoFile, setLeadPhotoFile] = useState<File | null>(null);
  const [leadIdProofFile, setLeadIdProofFile] = useState<File | null>(null);
  const [leadPhotoPreview, setLeadPhotoPreview] = useState("");
  const [creatingLead, setCreatingLead] = useState(false);
  const [feeAuditDraft, setFeeAuditDraft] = useState<FeeAuditDraft>(
    createEmptyFeeAuditDraft(),
  );
  const [savingFeeAudit, setSavingFeeAudit] = useState(false);
  const [deletingStudent, setDeletingStudent] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [createModalTab, setCreateModalTab] = useState<
    "identity" | "contact" | "address" | "proofs"
  >("identity");
  const [leadLocationSuggestion, setLeadLocationSuggestion] =
    useState<AddressSuggestion | null>(null);
  const [studentLocationSuggestion, setStudentLocationSuggestion] =
    useState<AddressSuggestion | null>(null);
  const [uploadingAssetKind, setUploadingAssetKind] = useState<
    "photo" | "idProof" | "gallery" | null
  >(null);
  const [assetLibraryKind, setAssetLibraryKind] = useState<
    "photo" | "idProof" | "gallery" | null
  >(null);
  const [profileTab, setProfileTab] = useState<
    "profile" | "fees" | "conversations" | "media"
  >("profile");

  useEffect(() => {
    void Promise.all([fetchStudents(), fetchAcademicOptions()]);
  }, []);

  useEffect(() => {
    if (!leadPhotoFile) {
      setLeadPhotoPreview("");
      return;
    }
    const objectUrl = URL.createObjectURL(leadPhotoFile);
    setLeadPhotoPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [leadPhotoFile]);

  const syncStudentIntoState = (student: Student) => {
    const mergedStudent = {
      ...selectedStudent,
      ...student,
      conversations:
        student.conversations || selectedStudent?.conversations || [],
      feeAudits: student.feeAudits || selectedStudent?.feeAudits || [],
    } as Student;
    setSelectedStudent(mergedStudent);
    setStudentDraft(buildStudentDraft(mergedStudent));
    setStudents((current) => {
      const existing = current.some((item) => item.id === student.id);
      if (!existing) return [student, ...current];
      return current.map((item) =>
        item.id === student.id ? { ...item, ...student } : item,
      );
    });
  };

  const fetchStudents = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/students");
      if (!res.ok) throw new Error("Failed to load students");
      const data = await res.json();
      setStudents(Array.isArray(data) ? data : []);
    } catch {
      toast.error("Could not load student directory.");
    } finally {
      setLoading(false);
    }
  };

  const fetchAcademicOptions = async () => {
    try {
      const response = await fetch("/api/operations/academic-options", {
        cache: "no-store",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(data.error || "Failed to load classes and batches.");
      setAcademicOptions(Array.isArray(data.classes) ? data.classes : []);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not load classes and batches.",
      );
    }
  };

  const fetchStudentDetails = async (id: string) => {
    try {
      setDetailsLoading(true);
      const res = await fetch(`/api/students/${id}`);
      if (!res.ok) throw new Error("Failed to load details");
      const data = await res.json();
      setSelectedStudent(data);
      setStudentDraft(buildStudentDraft(data));
    } catch {
      toast.error("Could not load student profile.");
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleCreateLead = async (event: React.FormEvent) => {
    event.preventDefault();
    if (creatingLead) return;
    if (leadForm.name.trim().length < 2) {
      setCreateModalTab("identity");
      toast.error("Student name must contain at least 2 characters.");
      return;
    }
    if (Boolean(leadForm.academicClassId) !== Boolean(leadForm.academicBatchId)) {
      setCreateModalTab("identity");
      toast.error("Select both a class and batch, or leave both unassigned.");
      return;
    }
    try {
      setCreatingLead(true);
      const res = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...leadForm,
          location: leadForm.location || leadForm.addressLine,
          tags: leadForm.tags
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
          status: "LEAD",
          leadConfidence: "WARM",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const firstField = Object.keys(data?.fieldErrors || {})[0];
        if (
          [
            "phone",
            "parentPhone",
            "email",
            "admissionDate",
            "totalFees",
          ].includes(firstField)
        )
          setCreateModalTab("contact");
        else if (
          ["addressLine", "pinCode", "aadhaarOrIdNumber"].includes(firstField)
        )
          setCreateModalTab("address");
        else if (["photoUrl", "idProofUrl"].includes(firstField))
          setCreateModalTab("proofs");
        else setCreateModalTab("identity");
        throw new Error(data.error || "Failed to create student");
      }
      const student = data?.student;

      if (data?.duplicate && student?.id) {
        toast.success("Lead already exists. Opened the existing profile.");
        setIsAddLeadModalOpen(false);
        setCreateModalTab("identity");
        setLeadForm(createEmptyLeadForm());
        setLeadPhotoFile(null);
        setLeadIdProofFile(null);
        setLeadLocationSuggestion(null);
        await Promise.all([fetchStudents(), fetchStudentDetails(student.id)]);
        return;
      }

      const uploadWarnings: string[] = [];
      if (student?.id && (leadPhotoFile || leadIdProofFile)) {
        for (const [kind, file] of [["photo", leadPhotoFile], ["idProof", leadIdProofFile]] as const) {
          if (!file) continue;
          const uploadBody = new FormData();
          uploadBody.append("kind", kind);
          uploadBody.append("files", file);
          const uploadResponse = await fetchUploadWithRetry(`/api/students/${student.id}/assets`, { method: "POST", body: uploadBody });
          const uploadData = await uploadResponse.json().catch(() => ({}));
          if (!uploadResponse.ok) {
            uploadWarnings.push(uploadData.error || `${kind === "photo" ? "Photo" : "ID proof"} upload failed`);
          }
        }
      }

      if (uploadWarnings.length) {
        toast.error(`Student saved. ${uploadWarnings.join(" ")}`);
      } else {
        toast.success("Lead registered!");
      }
      setLeadForm(createEmptyLeadForm());
      setLeadPhotoFile(null);
      setLeadIdProofFile(null);
      setLeadLocationSuggestion(null);
      setCreateModalTab("identity");
      setIsAddLeadModalOpen(false);
      await fetchStudents();
      if (student?.id) {
        await fetchStudentDetails(student.id);
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Error creating student.",
      );
    } finally {
      setCreatingLead(false);
    }
  };

  const handleUpdateStatus = async (
    status: Student["status"],
    confidence?: Student["leadConfidence"],
  ) => {
    if (!selectedStudent) return;
    try {
      const res = await fetch(`/api/students/${selectedStudent.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          ...(confidence ? { leadConfidence: confidence } : {}),
        }),
      });
      if (!res.ok) throw new Error("Update failed");
      toast.success("Student status updated");
      await Promise.all([
        fetchStudentDetails(selectedStudent.id),
        fetchStudents(),
      ]);
    } catch {
      toast.error("Failed to update student.");
    }
  };

  const handleSaveProfile = async () => {
    if (!selectedStudent) return;
    try {
      setSavingProfile(true);
      const res = await fetch(`/api/students/${selectedStudent.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentCode: studentDraft.studentCode.trim() || null,
          name: studentDraft.name.trim(),
          guardianName: studentDraft.guardianName.trim() || null,
          dateOfBirth: studentDraft.dateOfBirth || null,
          gender: studentDraft.gender || null,
          phone: studentDraft.phone.trim() || null,
          parentPhone: studentDraft.parentPhone.trim() || null,
          email: studentDraft.email.trim() || null,
          addressLine: studentDraft.addressLine.trim() || null,
          pinCode: studentDraft.pinCode.trim() || null,
          aadhaarOrIdNumber: studentDraft.aadhaarOrIdNumber.trim() || null,
          idProofUrl: studentDraft.idProofUrl.trim() || null,
          photoUrl: studentDraft.photoUrl.trim() || null,
          admissionDate: studentDraft.admissionDate || null,
          courseEnrolled: studentDraft.courseEnrolled.trim() || null,
          academicClassId: studentDraft.academicClassId,
          academicBatchId: studentDraft.academicBatchId,
          totalFees: studentDraft.totalFees.trim() || null,
          location: studentDraft.location.trim() || null,
          tags: studentDraft.tags
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
        }),
      });
      const updated = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(updated.error || "Save failed");
      toast.success("Student profile saved");
      syncStudentIntoState(updated);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save profile.",
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddFeeAudit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedStudent || savingFeeAudit) return;
    if (feeAuditDraft.type !== "NOTE" && !feeAuditDraft.amount.trim()) {
      toast.error("Amount is required for this fee entry.");
      return;
    }
    if (feeAuditDraft.type !== "NOTE") {
      const amount = Number(feeAuditDraft.amount.replace(/,/g, ""));
      const feeError = validateStudentFeeEntry(
        feeSummary,
        feeAuditDraft.type,
        amount,
      );
      if (feeError) {
        toast.error(feeError);
        return;
      }
    } else if (!feeAuditDraft.note.trim()) {
      toast.error("Write a note for a note-only entry.");
      return;
    }

    try {
      setSavingFeeAudit(true);
      const res = await fetch(`/api/students/${selectedStudent.id}/fees`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: feeAuditDraft.type,
          amount:
            feeAuditDraft.type === "NOTE" ? null : feeAuditDraft.amount.trim(),
          note: feeAuditDraft.note.trim() || null,
          effectiveDate: feeAuditDraft.effectiveDate || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not add fee entry");
      toast.success("Fee audit updated");
      setFeeAuditDraft(createEmptyFeeAuditDraft());
      await fetchStudentDetails(selectedStudent.id);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not add fee entry.",
      );
    } finally {
      setSavingFeeAudit(false);
    }
  };

  const handleDeleteStudent = async () => {
    if (!selectedStudent || deletingStudent) return;
    try {
      setDeletingStudent(true);
      const res = await fetch(`/api/students/${selectedStudent.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not delete student");
      toast.success("Student deleted");
      setSelectedStudent(null);
      setMobilePane("list");
      setStudentDraft(buildStudentDraft(null));
      setFeeAuditDraft(createEmptyFeeAuditDraft());
      setShowDeleteConfirm(false);
      await fetchStudents();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not delete student.",
      );
    } finally {
      setDeletingStudent(false);
    }
  };

  const handleAddRemark = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedStudent || !remarkText.trim()) return;

    try {
      setSendingRemark(true);
      const res = await fetch(
        `/api/students/${selectedStudent.id}/conversations`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            remark: remarkText,
            channel: remarkChannel,
          }),
        },
      );
      if (!res.ok) throw new Error("Failed to add remark");
      setRemarkText("");
      toast.success("Timeline updated");
      await fetchStudentDetails(selectedStudent.id);
    } catch {
      toast.error("Error adding remark");
    } finally {
      setSendingRemark(false);
    }
  };

  const handleStudentAssetUpload = async (
    kind: "photo" | "idProof" | "gallery",
    files: FileList | null,
  ) => {
    if (!selectedStudent || !files?.length) return;

    try {
      setUploadingAssetKind(kind);
      const formData = new FormData();
      formData.append("kind", kind);
      Array.from(files).forEach((file) => formData.append("files", file));

      const response = await fetchUploadWithRetry(
        `/api/students/${selectedStudent.id}/assets`,
        {
          method: "POST",
          body: formData,
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Upload failed");

      if (data?.student) {
        syncStudentIntoState(data.student as Student);
      }

      toast.success(
        kind === "gallery"
          ? "Reference images added"
          : kind === "photo"
            ? "Student photo uploaded"
            : "ID proof uploaded",
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not upload file.",
      );
    } finally {
      setUploadingAssetKind(null);
    }
  };

  const handleStudentLibraryAsset = async (asset: OrganizationAsset) => {
    if (!selectedStudent || !assetLibraryKind) return;
    const kind = assetLibraryKind;
    try {
      setUploadingAssetKind(kind);
      const formData = new FormData();
      formData.append("kind", kind);
      formData.append("assetKey", asset.assetKey);
      const response = await fetchUploadWithRetry(
        `/api/students/${selectedStudent.id}/assets`,
        { method: "POST", body: formData },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Asset could not be attached.");
      if (data?.student) syncStudentIntoState(data.student as Student);
      setAssetLibraryKind(null);
      toast.success(kind === "gallery" ? "Library image added." : kind === "photo" ? "Student photo updated." : "ID proof updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Asset could not be attached.");
    } finally {
      setUploadingAssetKind(null);
    }
  };

  const removeStudentAsset = async (
    kind: "photo" | "idProof" | "gallery",
    assetUrl?: string,
  ) => {
    if (!selectedStudent) return;
    try {
      setUploadingAssetKind(kind);
      const response = await fetch(`/api/students/${selectedStudent.id}/assets`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, assetUrl }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Asset could not be removed.");
      if (data?.student) syncStudentIntoState(data.student as Student);
      toast.success("Student asset removed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Asset could not be removed.");
    } finally {
      setUploadingAssetKind(null);
    }
  };

  const filteredStudents = useMemo(
    () =>
      students.filter((student) => {
        const matchesSearch =
          student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (student.studentCode &&
            student.studentCode
              .toLowerCase()
              .includes(searchQuery.toLowerCase())) ||
          (student.phone && student.phone.includes(searchQuery)) ||
          (student.parentPhone && student.parentPhone.includes(searchQuery)) ||
          (student.location &&
            student.location.toLowerCase().includes(searchQuery.toLowerCase()));

        const matchesStatus =
          statusFilter === "ALL" || student.status === statusFilter;
        return matchesSearch && matchesStatus;
      }),
    [searchQuery, statusFilter, students],
  );

  const metrics = useMemo(() => {
    const activeCount = students.filter(
      (student) => student.status === "ACTIVE",
    ).length;
    const leadCount = students.filter(
      (student) => student.status === "LEAD",
    ).length;
    const hotCount = students.filter(
      (student) => student.leadConfidence === "HOT",
    ).length;
    const alumniCount = students.filter(
      (student) => student.status === "ALUMNI",
    ).length;
    return { activeCount, leadCount, hotCount, alumniCount };
  }, [students]);
  const feeSummary = useMemo(
    () =>
      computeStudentFeeSummary(
        selectedStudent?.totalFees,
        selectedStudent?.feeAudits || [],
      ),
    [selectedStudent],
  );
  const leadBatches = useMemo(
    () =>
      academicOptions.find((item) => item.id === leadForm.academicClassId)
        ?.batches || [],
    [academicOptions, leadForm.academicClassId],
  );
  const editBatches = useMemo(
    () =>
      academicOptions.find((item) => item.id === studentDraft.academicClassId)
        ?.batches || [],
    [academicOptions, studentDraft.academicClassId],
  );

  const openCreateStudent = () => {
    setIsAddLeadModalOpen(true);
  };

  return (
    <div className="page-container page-container-studio">
      {/* Premium fixed-height 3-panel shell */}
      <div className="mb-6 flex h-[calc(100dvh-112px)] min-h-[520px] flex-col overflow-hidden rounded-[32px] md:h-[88vh] md:min-h-[680px] border border-slate-200/80 bg-white shadow-[0_32px_90px_-54px_rgba(15,23,42,0.4)]">
        {/* Header bar */}
        <div className="flex shrink-0 items-center gap-3 border-b border-slate-100 px-5 py-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-violet-500 text-white">
            <GraduationCap className="h-4 w-4" />
          </div>
          <div className="hidden shrink-0 items-center gap-2 xl:flex">
            <span className="rounded-full border border-violet-100 bg-violet-50 px-3 py-1 text-[11px] font-semibold text-violet-700">
              {metrics.activeCount} active
            </span>
            <span className="rounded-full border border-amber-100 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-700">
              {metrics.leadCount} leads
            </span>
            <span className="rounded-full border border-rose-100 bg-rose-50 px-3 py-1 text-[11px] font-semibold text-rose-700">
              {metrics.hotCount} hot
            </span>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-600">
              {students.length} total
            </span>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={openCreateStudent}
              className="btn btn-primary text-xs"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              New Student
            </button>
          </div>
        </div>

        {/* Pane switcher for screens too narrow for all three panes */}
        {selectedStudent || detailsLoading ? (
          <div className="flex shrink-0 items-center gap-2 border-b border-slate-100 px-3 py-2 xl:hidden">
            <button
              type="button"
              onClick={() => setMobilePane("list")}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 md:hidden"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> All students
            </button>
            <div className="ml-auto inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 md:ml-0">
              {(["profile", "summary"] as const).map((pane) => (
                <button
                  key={pane}
                  type="button"
                  onClick={() => setMobilePane(pane)}
                  aria-pressed={mobilePane === pane || (pane === "profile" && mobilePane === "list")}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition ${
                    mobilePane === pane || (pane === "profile" && mobilePane === "list")
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {pane}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {/* 3-column body */}
        <div className="flex flex-1 overflow-hidden">
          {/* LEFT: Student directory (260px) */}
          <div className={`${mobilePane === "list" ? "flex" : "hidden"} w-full shrink-0 flex-col overflow-hidden border-r border-slate-100 bg-[#f4f6f8] md:flex md:w-[240px] xl:w-[260px]`}>
            {/* Search */}
            <div className="shrink-0 border-b border-slate-200/70 p-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search name, phone..."
                  className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm outline-none transition focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
                />
              </div>
            </div>
            {/* Status filter */}
            <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-slate-200/70 px-3 py-2">
              {STATUS_OPTIONS.map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] transition ${
                    statusFilter === status
                      ? "border-violet-500 bg-violet-500 text-white"
                      : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
                  }`}
                >
                  {status === "ALL" ? "All" : status}
                </button>
              ))}
            </div>
            {/* Student list */}
            <div className="flex-1 overflow-y-auto p-3">
              {loading ? (
                <div className="space-y-2">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="rounded-2xl border border-slate-200 bg-white p-3"
                    >
                      <div className="h-3 w-24 animate-pulse rounded-full bg-slate-100" />
                      <div className="mt-2 h-3 w-32 animate-pulse rounded-full bg-slate-100" />
                    </div>
                  ))}
                </div>
              ) : filteredStudents.length ? (
                <div className="space-y-1.5">
                  {filteredStudents.map((student) => (
                    <button
                      key={student.id}
                      type="button"
                      onClick={() => {
                        setMobilePane("profile");
                        void fetchStudentDetails(student.id);
                      }}
                      className={`w-full rounded-2xl border p-3 text-left transition ${
                        selectedStudent?.id === student.id
                          ? "border-violet-200 bg-violet-50/80 shadow-sm"
                          : "border-slate-200 bg-white hover:border-violet-200 hover:bg-violet-50/30"
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#3d6b4a,#26432f)] text-sm font-semibold text-white">
                          {student.name.charAt(0)}
                        </div>
                        <div className="min-w-0 flex-1">
                          {student.studentCode ? (
                            <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-violet-500">
                              {student.studentCode}
                            </p>
                          ) : null}
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {student.name}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                            {student.phone ? (
                              <span>{student.phone}</span>
                            ) : null}
                            {student.classLevel ? (
                              <span>· {student.classLevel}</span>
                            ) : null}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.18em] ${statusTone(student.status, student.leadConfidence)}`}
                        >
                          {student.status === "LEAD"
                            ? student.leadConfidence || "Lead"
                            : student.status}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <GraduationCap className="h-8 w-8 text-slate-300" />
                  <p className="mt-3 text-xs font-semibold text-slate-500">
                    No students match
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setStatusFilter("ALL");
                    }}
                    className="mt-2 text-xs text-violet-600 underline"
                  >
                    Clear filter
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* CENTER: Student profile + tabs */}
          <div className={`${mobilePane === "profile" ? "flex" : mobilePane === "list" ? "hidden md:flex" : "hidden"} min-w-0 flex-1 flex-col overflow-hidden xl:flex`}>
            {!selectedStudent && !detailsLoading ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center px-10">
                <div className="flex h-16 w-16 items-center justify-center rounded-[20px] border border-slate-200 bg-slate-50">
                  <UserCircle2 className="h-7 w-7 text-slate-300" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-700">
                    Select a student
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Click any student from the list to open their profile.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openCreateStudent}
                  className="btn btn-primary text-xs"
                >
                  <Plus className="mr-1.5 h-4 w-4" /> Add New Student
                </button>
              </div>
            ) : detailsLoading ? (
              <div className="flex flex-1 items-center justify-center">
                <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
                  <LoaderCircle className="h-5 w-5 animate-spin text-violet-500" />
                  <p className="text-sm font-semibold text-slate-900">
                    Loading profile
                  </p>
                </div>
              </div>
            ) : selectedStudent ? (
              <>
                {/* Profile hero */}
                <div className="flex shrink-0 items-center gap-4 border-b border-slate-100 px-5 py-3">
                  <SafeImage
                    src={selectedStudent.photoUrl}
                    alt={selectedStudent.name}
                    className="h-10 w-10 shrink-0 rounded-xl object-cover shadow"
                    fallback={
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#3d6b4a,#26432f)] text-base font-semibold text-white shadow">
                        {selectedStudent.name.charAt(0)}
                      </div>
                    }
                  />
                  <div className="min-w-0 flex-1">
                    {selectedStudent.studentCode ? (
                      <p className="text-[9px] font-bold uppercase tracking-[0.24em] text-violet-500">
                        {selectedStudent.studentCode}
                      </p>
                    ) : null}
                    <p className="truncate text-base font-bold text-slate-950">
                      {selectedStudent.name}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 mt-0.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.18em] ${statusTone(selectedStudent.status, selectedStudent.leadConfidence)}`}
                      >
                        {selectedStudent.status === "LEAD"
                          ? `Lead ${selectedStudent.leadConfidence || ""}`.trim()
                          : selectedStudent.status}
                      </span>
                      {selectedStudent.courseEnrolled ? (
                        <span className="text-[11px] text-slate-500">
                          {selectedStudent.courseEnrolled}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {selectedStudent.phone ? (
                      <a
                        href={`tel:${selectedStudent.phone}`}
                        className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-violet-200 hover:text-violet-600"
                      >
                        <Phone className="h-3.5 w-3.5" />
                      </a>
                    ) : null}
                    {selectedStudent.email ? (
                      <a
                        href={`mailto:${selectedStudent.email}`}
                        className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-violet-200 hover:text-violet-600"
                      >
                        <Mail className="h-3.5 w-3.5" />
                      </a>
                    ) : null}
                    <button
                      type="button"
                      onClick={handleSaveProfile}
                      disabled={savingProfile}
                      className="btn btn-primary text-xs"
                    >
                      {savingProfile ? (
                        <LoaderCircle className="mr-1 h-3.5 w-3.5 animate-spin" />
                      ) : null}
                      Save
                    </button>
                  </div>
                </div>

                {/* Tab bar */}
                <div className="flex shrink-0 gap-1 border-b border-slate-100 px-4 pt-2">
                  {(["profile", "fees", "conversations", "media"] as const).map(
                    (tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setProfileTab(tab)}
                        className={`rounded-t-xl border border-b-0 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] transition ${
                          profileTab === tab
                            ? "border-slate-200 bg-white text-violet-700"
                            : "border-transparent text-slate-500 hover:text-slate-700"
                        }`}
                      >
                        {tab}
                      </button>
                    ),
                  )}
                </div>

                {/* Tab content */}
                <div className="flex-1 overflow-y-auto p-5">
                  {profileTab === "profile" ? (
                    <div className="space-y-5">
                      {/* Quick info cards */}
                      <div className="grid gap-3 md:grid-cols-3">
                        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                            Student Phone
                          </p>
                          <p className="mt-2 text-sm font-semibold text-slate-900">
                            {selectedStudent.phone || "Not added"}
                          </p>
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                            Parent Phone
                          </p>
                          <p className="mt-2 text-sm font-semibold text-slate-900">
                            {selectedStudent.parentPhone || "Not added"}
                          </p>
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                            Admission Date
                          </p>
                          <p className="mt-2 text-sm font-semibold text-slate-900">
                            {selectedStudent.admissionDate
                              ? formatDateTime(selectedStudent.admissionDate)
                              : formatDateTime(selectedStudent.createdAt)}
                          </p>
                        </div>
                      </div>
                      {/* Profile edit form */}
                      <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
                        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                          Profile · Details
                        </p>
                        <div className="mt-4 grid gap-4 md:grid-cols-2">
                          {[
                            {
                              label: "Student ID",
                              key: "studentCode",
                              placeholder: "Auto generated",
                            },
                            {
                              label: "Full Name",
                              key: "name",
                              placeholder: "",
                            },
                            {
                              label: "Father / Mother Name",
                              key: "guardianName",
                              placeholder: "",
                            },
                            { label: "Email", key: "email", placeholder: "" },
                            {
                              label: "Student Phone",
                              key: "phone",
                              placeholder: "",
                            },
                            {
                              label: "Parent Phone",
                              key: "parentPhone",
                              placeholder: "",
                            },
                            {
                              label: "Aadhaar / ID Number",
                              key: "aadhaarOrIdNumber",
                              placeholder: "",
                            },
                            {
                              label: "Course Enrolled",
                              key: "courseEnrolled",
                              placeholder: "",
                            },
                            {
                              label: "Total Fees (₹)",
                              key: "totalFees",
                              placeholder: "0",
                            },
                            {
                              label: "Tags",
                              key: "tags",
                              placeholder: "agriculture, warm lead",
                            },
                          ].map(({ label, key, placeholder }) => (
                            <label key={key} className="space-y-1.5">
                              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">
                                {label}
                              </span>
                              <input
                                value={(studentDraft as any)[key]}
                                onChange={(event) =>
                                  setStudentDraft((current) => ({
                                    ...current,
                                    [key]: event.target.value,
                                  }))
                                }
                                placeholder={placeholder}
                                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100/70"
                              />
                            </label>
                          ))}
                          <label className="space-y-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">
                              Class
                            </span>
                            <select
                              value={studentDraft.academicClassId}
                              onChange={(event) =>
                                setStudentDraft((current) => ({
                                  ...current,
                                  academicClassId: event.target.value,
                                  academicBatchId: "",
                                  classLevel:
                                    academicOptions.find(
                                      (item) => item.id === event.target.value,
                                    )?.name || "",
                                }))
                              }
                              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100/70"
                            >
                              <option value="">Select saved class</option>
                              {academicOptions.map((item) => (
                                <option key={item.id} value={item.id}>
                                  {item.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="space-y-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">
                              Batch
                            </span>
                            <select
                              value={studentDraft.academicBatchId}
                              disabled={!studentDraft.academicClassId}
                              onChange={(event) =>
                                setStudentDraft((current) => ({
                                  ...current,
                                  academicBatchId: event.target.value,
                                  batchId: event.target.value,
                                }))
                              }
                              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100/70 disabled:bg-slate-100"
                            >
                              <option value="">Select saved batch</option>
                              {editBatches.map((item) => (
                                <option key={item.id} value={item.id}>
                                  {item.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="space-y-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">
                              Date of Birth
                            </span>
                            <input
                              type="date"
                              value={studentDraft.dateOfBirth}
                              onChange={(event) =>
                                setStudentDraft((current) => ({
                                  ...current,
                                  dateOfBirth: event.target.value,
                                }))
                              }
                              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100/70"
                            />
                          </label>
                          <label className="space-y-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">
                              Admission Date
                            </span>
                            <input
                              type="date"
                              value={studentDraft.admissionDate}
                              onChange={(event) =>
                                setStudentDraft((current) => ({
                                  ...current,
                                  admissionDate: event.target.value,
                                }))
                              }
                              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100/70"
                            />
                          </label>
                          <label className="space-y-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">
                              Gender
                            </span>
                            <select
                              value={studentDraft.gender}
                              onChange={(event) =>
                                setStudentDraft((current) => ({
                                  ...current,
                                  gender: event.target.value,
                                }))
                              }
                              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100/70"
                            >
                              <option value="">Select gender</option>
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                              <option value="Other">Other</option>
                            </select>
                          </label>
                        </div>
                        <div className="mt-4">
                          <label className="space-y-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">
                              Address
                            </span>
                            <AddressLookupInput
                              value={studentDraft.addressLine}
                              onChange={(value) =>
                                setStudentDraft((current) => ({
                                  ...current,
                                  addressLine: value,
                                }))
                              }
                              onSelectSuggestion={(
                                suggestion: AddressSuggestion,
                              ) => {
                                setStudentLocationSuggestion(suggestion);
                                setStudentDraft((current) => ({
                                  ...current,
                                  addressLine:
                                    suggestion.label || current.addressLine,
                                  pinCode:
                                    suggestion.postcode || current.pinCode,
                                  location:
                                    suggestion.city ||
                                    suggestion.district ||
                                    current.location,
                                }));
                              }}
                              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100/70"
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  ) : profileTab === "fees" ? (
                    <div className="space-y-5">
                      {/* Fee summary */}
                      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        {[
                          {
                            label: "Total",
                            value: formatCurrency(feeSummary.adjustedTotal),
                            color: "text-slate-900",
                          },
                          {
                            label: "Paid",
                            value: formatCurrency(feeSummary.payments),
                            color: "text-emerald-700",
                          },
                          {
                            label: "Pending",
                            value: formatCurrency(feeSummary.pending),
                            color:
                              feeSummary.pending > 0
                                ? "text-rose-700"
                                : "text-slate-900",
                          },
                          {
                            label: "Unallocated credit",
                            value: formatCurrency(feeSummary.credit),
                            color:
                              feeSummary.credit > 0
                                ? "text-amber-700"
                                : "text-slate-900",
                          },
                        ].map((item) => (
                          <div
                            key={item.label}
                            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                          >
                            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                              {item.label}
                            </p>
                            <p
                              className={`mt-2 text-xl font-bold ${item.color}`}
                            >
                              {item.value}
                            </p>
                          </div>
                        ))}
                      </div>
                      {feeSummary.credit > 0 ? (
                        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                          This legacy ledger has{" "}
                          {formatCurrency(feeSummary.credit)} received above
                          configured fees. Set the correct total fees or record
                          an eligible refund; new overpayments are blocked.
                        </div>
                      ) : null}
                      <div className="rounded-[24px] border border-violet-200 bg-violet-50/40 p-5">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                          <label className="flex-1 space-y-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-violet-700">
                              Base total fees (₹)
                            </span>
                            <input
                              type="number"
                              min="0"
                              max="1000000000"
                              step="1"
                              value={studentDraft.totalFees}
                              onChange={(event) =>
                                setStudentDraft((current) => ({
                                  ...current,
                                  totalFees: event.target.value,
                                }))
                              }
                              placeholder="Set total fees before recording payments"
                              className="w-full rounded-2xl border border-violet-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100/70"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={handleSaveProfile}
                            disabled={savingProfile}
                            className="btn btn-primary justify-center rounded-2xl px-5 py-3 text-sm disabled:opacity-60"
                          >
                            {savingProfile ? "Saving..." : "Save total fees"}
                          </button>
                        </div>
                        <p className="mt-2 text-xs text-slate-500">
                          Payments and waivers cannot exceed the live pending
                          balance. Refunds cannot exceed received payments.
                        </p>
                      </div>
                      {/* Add fee entry */}
                      <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
                        <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                          Add Fee Entry
                        </p>
                        <form
                          onSubmit={handleAddFeeAudit}
                          className="space-y-3"
                        >
                          <div className="grid gap-3 md:grid-cols-2">
                            <label className="space-y-1.5">
                              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">
                                Entry Type
                              </span>
                              <select
                                value={feeAuditDraft.type}
                                onChange={(event) =>
                                  setFeeAuditDraft((current) => ({
                                    ...current,
                                    type: event.target
                                      .value as StudentFeeAuditType,
                                  }))
                                }
                                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100/70"
                              >
                                {STUDENT_FEE_AUDIT_TYPES.map((type) => (
                                  <option key={type} value={type}>
                                    {type}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="space-y-1.5">
                              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">
                                Amount (₹)
                              </span>
                              <div className="relative">
                                <IndianRupee className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <input
                                  type="number"
                                  min="1"
                                  max={
                                    feeAuditDraft.type === "PAYMENT" ||
                                    feeAuditDraft.type === "WAIVER"
                                      ? Math.max(feeSummary.pending, 1)
                                      : undefined
                                  }
                                  step="1"
                                  value={feeAuditDraft.amount}
                                  onChange={(event) =>
                                    setFeeAuditDraft((current) => ({
                                      ...current,
                                      amount: event.target.value,
                                    }))
                                  }
                                  placeholder="0"
                                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-3 text-sm outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100/70"
                                />
                              </div>
                            </label>
                            <label className="space-y-1.5">
                              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">
                                Effective Date
                              </span>
                              <input
                                type="date"
                                value={feeAuditDraft.effectiveDate}
                                onChange={(event) =>
                                  setFeeAuditDraft((current) => ({
                                    ...current,
                                    effectiveDate: event.target.value,
                                  }))
                                }
                                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100/70"
                              />
                            </label>
                            <label className="space-y-1.5">
                              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">
                                Note
                              </span>
                              <input
                                value={feeAuditDraft.note}
                                onChange={(event) =>
                                  setFeeAuditDraft((current) => ({
                                    ...current,
                                    note: event.target.value,
                                  }))
                                }
                                placeholder="Receipt, waiver, manual note"
                                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100/70"
                              />
                            </label>
                          </div>
                          <button
                            type="submit"
                            disabled={savingFeeAudit}
                            className="btn btn-primary w-full justify-center rounded-2xl px-4 py-3 text-sm disabled:opacity-60"
                          >
                            {savingFeeAudit ? (
                              <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                              <IndianRupee className="mr-2 h-4 w-4" />
                            )}
                            {savingFeeAudit ? "Updating..." : "Add fee entry"}
                          </button>
                        </form>
                      </div>
                      {/* Fee history */}
                      <div className="space-y-3">
                        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                          Fee History
                        </p>
                        {(selectedStudent.feeAudits || []).length ? (
                          (selectedStudent.feeAudits || []).map((entry) => (
                            <div
                              key={entry.id}
                              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                            >
                              <div className="flex items-center justify-between gap-3">
                                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">
                                  {entry.type}
                                </span>
                                <span className="text-sm font-bold text-slate-900">
                                  {entry.amount
                                    ? formatCurrency(entry.amount)
                                    : "Note"}
                                </span>
                              </div>
                              {entry.note ? (
                                <p className="mt-2 text-sm text-slate-700">
                                  {entry.note}
                                </p>
                              ) : null}
                              <div className="mt-2 flex gap-2 text-[11px] text-slate-500">
                                <span>
                                  {formatDateTime(entry.effectiveDate)}
                                </span>
                                {entry.member?.name ? (
                                  <span>· {entry.member.name}</span>
                                ) : null}
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-4 text-center text-sm text-slate-500">
                            No fee entries yet.
                          </div>
                        )}
                      </div>
                    </div>
                  ) : profileTab === "conversations" ? (
                    <div className="space-y-5">
                      {/* Add conversation note */}
                      <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
                        <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                          Add Timeline Note
                        </p>
                        <form onSubmit={handleAddRemark} className="space-y-3">
                          <select
                            value={remarkChannel}
                            onChange={(event) =>
                              setRemarkChannel(event.target.value)
                            }
                            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100/70"
                          >
                            <option value="PHONE">Phone Call</option>
                            <option value="WHATSAPP">WhatsApp</option>
                            <option value="IN_PERSON">In Person</option>
                            <option value="EMAIL">Email</option>
                            <option value="OTHER">Other</option>
                          </select>
                          <textarea
                            value={remarkText}
                            onChange={(event) =>
                              setRemarkText(event.target.value)
                            }
                            placeholder="Log a call summary, admission interest, follow-up, scholarship note..."
                            className="min-h-[110px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100/70"
                          />
                          <button
                            type="submit"
                            disabled={!remarkText.trim() || sendingRemark}
                            className="btn btn-primary w-full justify-center rounded-2xl px-4 py-3 text-sm disabled:opacity-60"
                          >
                            {sendingRemark ? (
                              <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                              <Send className="mr-2 h-4 w-4" />
                            )}
                            {sendingRemark
                              ? "Saving..."
                              : "Add conversation note"}
                          </button>
                        </form>
                      </div>
                      {/* Conversation history */}
                      <div className="space-y-3">
                        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                          History · {selectedStudent.conversations?.length || 0}{" "}
                          entries
                        </p>
                        {selectedStudent.conversations?.length ? (
                          selectedStudent.conversations.map((conversation) => (
                            <div
                              key={conversation.id}
                              className="flex gap-4 rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm"
                            >
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
                                {conversation.channel === "PHONE" ? (
                                  <Phone className="h-4 w-4" />
                                ) : conversation.channel === "WHATSAPP" ? (
                                  <MessageSquare className="h-4 w-4" />
                                ) : conversation.channel === "EMAIL" ? (
                                  <Mail className="h-4 w-4" />
                                ) : (
                                  <User className="h-4 w-4" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">
                                    {conversation.channel}
                                  </span>
                                  <span className="text-xs text-slate-400">
                                    {formatDateTime(conversation.date)}
                                  </span>
                                </div>
                                <p className="mt-2 text-sm leading-6 text-slate-700">
                                  {conversation.remark}
                                </p>
                                {conversation.member?.name ? (
                                  <p className="mt-2 text-xs text-slate-500">
                                    by{" "}
                                    <span className="font-semibold text-slate-700">
                                      {conversation.member.name}
                                    </span>
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="rounded-[24px] border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-sm text-slate-500">
                            No timeline entries yet.
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    /* Media tab */
                    <div className="space-y-4">
                      <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
                        <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                          Media & Proofs
                        </p>
                        <div className="space-y-3">
                          {[
                            {
                              label: "Upload primary photo",
                              accept: "image/*",
                              kind: "photo" as const,
                            },
                            {
                              label: "Upload Aadhaar / ID proof",
                              accept: "image/*,application/pdf",
                              kind: "idProof" as const,
                            },
                            {
                              label: "Add reference photos for AI/media",
                              accept: "image/*",
                              kind: "gallery" as const,
                            },
                          ].map(({ label, accept, kind }) => (
                            <div key={kind} className="flex items-stretch gap-2">
                              <label
                                onDragOver={(event) => event.preventDefault()}
                                onDrop={(event) => {
                                  event.preventDefault();
                                  void handleStudentAssetUpload(kind, event.dataTransfer.files);
                                }}
                                className="flex flex-1 cursor-pointer items-center justify-between rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-violet-200 hover:bg-violet-50/50"
                              >
                                <span><span className="block">{label}</span><span className="mt-0.5 block text-[10px] font-normal text-slate-400">Choose or drop files here</span></span>
                                <input
                                  type="file"
                                  accept={accept}
                                  multiple={kind === "gallery"}
                                  disabled={uploadingAssetKind !== null}
                                  className="hidden"
                                  onChange={(event) => {
                                    void handleStudentAssetUpload(kind, event.target.files);
                                    event.currentTarget.value = "";
                                  }}
                                />
                                <span className="text-xs text-violet-600">{uploadingAssetKind === kind ? "Uploading..." : "Device"}</span>
                              </label>
                              <button type="button" disabled={uploadingAssetKind !== null} onClick={() => setAssetLibraryKind(kind)} className="rounded-2xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 hover:border-violet-200 hover:text-violet-700">Library</button>
                            </div>
                          ))}
                        </div>
                        {selectedStudent.photoUrl ? (
                          <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                              Primary Photo
                            </p>
                            <div className="relative mt-3">
                              <SafeImage src={selectedStudent.photoUrl} alt={selectedStudent.name} className="h-40 w-full rounded-2xl object-cover" fallback={<div className="flex h-40 w-full items-center justify-center rounded-2xl bg-slate-100 text-xs font-semibold text-slate-400">Photo unavailable</div>} />
                              <button type="button" disabled={uploadingAssetKind !== null} onClick={() => void removeStudentAsset("photo")} className="absolute right-2 top-2 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-rose-600 shadow">Remove</button>
                            </div>
                          </div>
                        ) : null}
                        {selectedStudent.galleryImageUrls?.length ? (
                          <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                              Reference Gallery
                            </p>
                            <div className="mt-3 grid grid-cols-2 gap-3">
                              {selectedStudent.galleryImageUrls.map(
                                (imageUrl) => (
                                  <div key={imageUrl} className="relative">
                                    <SafeImage src={imageUrl} alt="Student reference" className="h-28 w-full rounded-2xl object-cover" fallback={<div className="h-28 w-full rounded-2xl bg-slate-100" />} />
                                    <button type="button" disabled={uploadingAssetKind !== null} onClick={() => void removeStudentAsset("gallery", imageUrl)} className="absolute right-2 top-2 rounded-full bg-white/95 px-2 py-1 text-[9px] font-bold text-rose-600 shadow">Remove</button>
                                  </div>
                                ),
                              )}
                            </div>
                          </div>
                        ) : null}
                        {selectedStudent.idProofUrl ? (
                          <a
                            href={selectedStudent.idProofUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-4 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-violet-200 hover:text-violet-700"
                          >
                            <ArrowUpRight className="h-4 w-4" />
                            Open uploaded ID proof
                          </a>
                        ) : null}
                        {selectedStudent.idProofUrl ? <button type="button" disabled={uploadingAssetKind !== null} onClick={() => void removeStudentAsset("idProof")} className="ml-2 rounded-full border border-rose-200 bg-white px-4 py-2 text-sm font-semibold text-rose-600">Remove proof</button> : null}
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : null}
          </div>

          {/* RIGHT: Summary + controls (300px) */}
          <div className={`${mobilePane === "summary" ? "flex flex-1" : "hidden"} w-full min-w-0 flex-col overflow-hidden border-l border-slate-100 bg-[#f4f6f8] xl:flex xl:w-[300px] xl:flex-none xl:shrink-0`}>
            <div className="flex-1 overflow-y-auto p-4">
              {selectedStudent ? (
                <div className="space-y-4">
                  {/* Lead state controls */}
                  <div className="rounded-[20px] border border-slate-200 bg-white p-4 shadow-sm">
                    <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                      Lead Pipeline
                    </p>
                    <div className="mt-3 space-y-2">
                      {CONFIDENCE_OPTIONS.map((confidence) => (
                        <button
                          key={confidence}
                          type="button"
                          onClick={() => handleUpdateStatus("LEAD", confidence)}
                          className={`w-full rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                            selectedStudent.leadConfidence === confidence &&
                            selectedStudent.status === "LEAD"
                              ? "border-violet-200 bg-violet-50 text-violet-700"
                              : "border-slate-200 bg-slate-50 text-slate-600 hover:border-violet-200 hover:bg-violet-50/60"
                          }`}
                        >
                          Mark as {confidence}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus("ACTIVE")}
                        className="btn btn-primary w-full justify-center rounded-xl px-3 py-2 text-xs"
                      >
                        <ArrowUpRight className="mr-1.5 h-3.5 w-3.5" />
                        Enroll as Active
                      </button>
                    </div>
                  </div>

                  {/* Fee summary */}
                  <div className="rounded-[20px] border border-slate-200 bg-white p-4 shadow-sm">
                    <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                      Fee Summary
                    </p>
                    <div className="mt-3 space-y-2">
                      {[
                        {
                          label: "Total",
                          value: formatCurrency(feeSummary.adjustedTotal),
                        },
                        {
                          label: "Paid",
                          value: formatCurrency(feeSummary.payments),
                        },
                        {
                          label: "Pending",
                          value: formatCurrency(feeSummary.pending),
                        },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2"
                        >
                          <span className="text-[11px] font-semibold text-slate-500">
                            {item.label}
                          </span>
                          <span className="text-sm font-bold text-slate-900">
                            {item.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Signals */}
                  <div className="rounded-[20px] border border-slate-200 bg-white p-4 shadow-sm">
                    <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                      Signals
                    </p>
                    <div className="mt-3 space-y-2">
                      <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                          Location
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {studentLocationSuggestion?.city ||
                            studentLocationSuggestion?.district ||
                            selectedStudent.location ||
                            "Not mapped"}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                          Tags
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {(selectedStudent.tags || []).length ? (
                            selectedStudent.tags.map((tag) => (
                              <span
                                key={tag}
                                className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600"
                              >
                                {tag}
                              </span>
                            ))
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              No tags
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                          Owner
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {selectedStudent.assignedUser?.name || "Unassigned"}
                        </p>
                        {selectedStudent.assignedUser?.designation ? (
                          <p className="text-[11px] text-slate-500">
                            {selectedStudent.assignedUser.designation}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {/* Danger zone */}
                  <div className="rounded-[20px] border border-rose-100 bg-rose-50/60 p-4">
                    <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-rose-500">
                      Danger
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowDeleteConfirm(true)}
                      disabled={deletingStudent}
                      className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-3 py-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                    >
                      {deletingStudent ? (
                        <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      {deletingStudent ? "Deleting..." : "Delete student"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <Users className="h-8 w-8 text-slate-300" />
                  <p className="mt-3 text-xs text-slate-400">
                    Select a student to see summary
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <WorkflowBridge
        title="Connected workflows"
        links={[
          {
            label: "Staff & Members",
            href: "/content-studio/members",
            icon: Users,
            description: "assign owners to students",
          },
          {
            label: "WhatsApp",
            href: "/content-studio/whatsapp",
            icon: Send,
            description: "send class messages",
          },
          {
            label: "Media Studio",
            href: "/content-studio/media",
            icon: Sparkles,
            description: "generate student content",
          },
        ]}
      />

      <ConfirmDialog
        open={showDeleteConfirm}
        title={`Delete ${selectedStudent?.name ?? "this student"}?`}
        description="This will permanently remove the student record, all conversations, and fee history. This cannot be undone."
        confirmLabel="Delete Student"
        cancelLabel="Keep"
        variant="danger"
        loading={deletingStudent}
        onConfirm={handleDeleteStudent}
        onCancel={() => setShowDeleteConfirm(false)}
      />

      {isAddLeadModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-[32px] border border-slate-200/80 bg-white shadow-[0_40px_120px_-40px_rgba(15,23,42,0.4)]">
            {/* Header */}
            <div className="flex shrink-0 items-center gap-4 bg-gradient-to-r from-violet-600 to-violet-500 px-6 py-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/20">
                <GraduationCap className="h-5 w-5 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-violet-200">
                  Admissions
                </p>
                <h3 className="text-lg font-bold text-white">
                  New student record
                </h3>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-white">
                  Step{" "}
                  {(
                    ["identity", "contact", "address", "proofs"] as const
                  ).indexOf(createModalTab) + 1}{" "}
                  of 4
                </span>
                <button
                  type="button"
                  disabled={creatingLead}
                  onClick={() => {
                    setIsAddLeadModalOpen(false);
                    setCreateModalTab("identity");
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Tab bar */}
            <div className="flex shrink-0 gap-1 border-b border-slate-100 bg-slate-50/60 px-4 pt-3">
              {[
                { key: "identity" as const, label: "Identity" },
                { key: "contact" as const, label: "Contact" },
                { key: "address" as const, label: "Address" },
                { key: "proofs" as const, label: "Proofs" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setCreateModalTab(tab.key)}
                  className={`rounded-t-xl border border-b-0 px-5 py-2.5 text-xs font-semibold transition ${
                    createModalTab === tab.key
                      ? "border-slate-200 bg-white text-violet-700"
                      : "border-transparent text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <form
              onSubmit={handleCreateLead}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="flex-1 overflow-y-auto p-6">
                {/* Identity tab */}
                {createModalTab === "identity" && (
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <label className="space-y-1.5">
                      <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                        Student ID
                      </span>
                      <input
                        value={leadForm.studentCode}
                        onChange={(event) =>
                          setLeadForm((current) => ({
                            ...current,
                            studentCode: event.target.value,
                          }))
                        }
                        placeholder="Auto"
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-50"
                      />
                    </label>
                    <label className="space-y-1.5 md:col-span-2">
                      <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                        Full Name <span className="text-rose-500">*</span>
                      </span>
                      <input
                        required
                        value={leadForm.name}
                        onChange={(event) =>
                          setLeadForm((current) => ({
                            ...current,
                            name: event.target.value,
                          }))
                        }
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-50"
                      />
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                        Gender
                      </span>
                      <select
                        value={leadForm.gender}
                        onChange={(event) =>
                          setLeadForm((current) => ({
                            ...current,
                            gender: event.target.value,
                          }))
                        }
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-50"
                      >
                        <option value="">Select</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                        <option value="Prefer not to say">
                          Prefer not to say
                        </option>
                      </select>
                    </label>
                    <label className="space-y-1.5 md:col-span-2">
                      <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                        Father / Mother Name
                      </span>
                      <input
                        value={leadForm.guardianName}
                        onChange={(event) =>
                          setLeadForm((current) => ({
                            ...current,
                            guardianName: event.target.value,
                          }))
                        }
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-50"
                      />
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                        Date of Birth
                      </span>
                      <input
                        type="date"
                        value={leadForm.dateOfBirth}
                        onChange={(event) =>
                          setLeadForm((current) => ({
                            ...current,
                            dateOfBirth: event.target.value,
                          }))
                        }
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-50"
                      />
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                        Class <span className="text-slate-400">(optional)</span>
                      </span>
                      <select
                        value={leadForm.academicClassId}
                        onChange={(event) =>
                          setLeadForm((current) => ({
                            ...current,
                            academicClassId: event.target.value,
                            academicBatchId: "",
                            classLevel:
                              academicOptions.find(
                                (item) => item.id === event.target.value,
                              )?.name || "",
                          }))
                        }
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-50"
                      >
                        <option value="">Select saved class</option>
                        {academicOptions
                          .filter((item) => item.status !== "Paused")
                          .map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                      </select>
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                        Batch <span className="text-slate-400">(optional)</span>
                      </span>
                      <select
                        disabled={!leadForm.academicClassId}
                        value={leadForm.academicBatchId}
                        onChange={(event) =>
                          setLeadForm((current) => ({
                            ...current,
                            academicBatchId: event.target.value,
                            batchId: event.target.value,
                          }))
                        }
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-50 disabled:bg-slate-100"
                      >
                        <option value="">Select saved batch</option>
                        {leadBatches
                          .filter((item) => item.status !== "Paused")
                          .map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                              {item.capacity
                                ? ` · ${item.studentCount}/${item.capacity}`
                                : ""}
                            </option>
                          ))}
                      </select>
                    </label>
                  </div>
                )}

                {/* Contact tab */}
                {createModalTab === "contact" && (
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <label className="space-y-1.5">
                      <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                        Student Mobile
                      </span>
                      <input
                        type="tel"
                        inputMode="tel"
                        value={leadForm.phone}
                        onChange={(event) =>
                          setLeadForm((current) => ({
                            ...current,
                            phone: event.target.value,
                          }))
                        }
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-50"
                      />
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                        Parent Mobile
                      </span>
                      <input
                        type="tel"
                        inputMode="tel"
                        value={leadForm.parentPhone}
                        onChange={(event) =>
                          setLeadForm((current) => ({
                            ...current,
                            parentPhone: event.target.value,
                          }))
                        }
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-50"
                      />
                    </label>
                    <label className="space-y-1.5 md:col-span-2">
                      <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                        Email
                      </span>
                      <input
                        type="email"
                        value={leadForm.email}
                        onChange={(event) =>
                          setLeadForm((current) => ({
                            ...current,
                            email: event.target.value,
                          }))
                        }
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-50"
                      />
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                        Admission Date
                      </span>
                      <input
                        type="date"
                        value={leadForm.admissionDate}
                        onChange={(event) =>
                          setLeadForm((current) => ({
                            ...current,
                            admissionDate: event.target.value,
                          }))
                        }
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-50"
                      />
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                        Course Enrolled
                      </span>
                      <input
                        value={leadForm.courseEnrolled}
                        onChange={(event) =>
                          setLeadForm((current) => ({
                            ...current,
                            courseEnrolled: event.target.value,
                          }))
                        }
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-50"
                      />
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                        Total Fees
                      </span>
                      <input
                        type="number"
                        min="0"
                        max="1000000000"
                        step="1"
                        value={leadForm.totalFees}
                        onChange={(event) =>
                          setLeadForm((current) => ({
                            ...current,
                            totalFees: event.target.value,
                          }))
                        }
                        placeholder="e.g. 45000"
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-50"
                      />
                    </label>
                    <label className="space-y-1.5 md:col-span-2">
                      <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                        Tags
                      </span>
                      <input
                        value={leadForm.tags}
                        onChange={(event) =>
                          setLeadForm((current) => ({
                            ...current,
                            tags: event.target.value,
                          }))
                        }
                        placeholder="biology, agriculture"
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-50"
                      />
                    </label>
                  </div>
                )}

                {/* Address tab */}
                {createModalTab === "address" && (
                  <div className="space-y-4">
                    <AddressLookupInput
                      value={leadForm.location}
                      onChange={(value) =>
                        setLeadForm((current) => ({
                          ...current,
                          location: value,
                        }))
                      }
                      onSelectSuggestion={setLeadLocationSuggestion}
                      placeholder="Search village, city, district, state..."
                      inputClassName="w-full rounded-2xl border border-slate-200 bg-white pl-10 pr-4 py-3 text-sm outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-50"
                      panelClassName="relative z-20 mt-3 space-y-2 rounded-[20px] border border-slate-200 bg-white p-3 shadow-[0_24px_50px_-24px_rgba(15,23,42,0.3)]"
                      helperText=""
                    />
                    {leadLocationSuggestion ? (
                      <div className="grid gap-3 rounded-[20px] border border-slate-200 bg-white p-4 md:grid-cols-4">
                        {[
                          {
                            label: "Village",
                            value: leadLocationSuggestion.village || "—",
                          },
                          {
                            label: "City",
                            value: leadLocationSuggestion.city || "—",
                          },
                          {
                            label: "District",
                            value: leadLocationSuggestion.district || "—",
                          },
                          {
                            label: "State",
                            value: leadLocationSuggestion.state || "—",
                          },
                        ].map((item) => (
                          <div
                            key={item.label}
                            className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3"
                          >
                            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                              {item.label}
                            </p>
                            <p className="mt-2 text-sm font-semibold text-slate-900">
                              {item.value}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : null}
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                      <label className="space-y-1.5 xl:col-span-2">
                        <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                          Full Address
                        </span>
                        <textarea
                          value={leadForm.addressLine}
                          onChange={(event) =>
                            setLeadForm((current) => ({
                              ...current,
                              addressLine: event.target.value,
                            }))
                          }
                          className="min-h-[96px] w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-50"
                        />
                      </label>
                      <label className="space-y-1.5">
                        <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                          PIN Code
                        </span>
                        <input
                          value={leadForm.pinCode}
                          onChange={(event) =>
                            setLeadForm((current) => ({
                              ...current,
                              pinCode: event.target.value,
                            }))
                          }
                          className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-50"
                        />
                      </label>
                      <label className="space-y-1.5">
                        <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                          Aadhaar / ID Number
                        </span>
                        <input
                          value={leadForm.aadhaarOrIdNumber}
                          onChange={(event) =>
                            setLeadForm((current) => ({
                              ...current,
                              aadhaarOrIdNumber: event.target.value,
                            }))
                          }
                          className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-50"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* Proofs tab */}
                {createModalTab === "proofs" && (
                  <div className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-2">
                      <label onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); setLeadPhotoFile(event.dataTransfer.files?.[0] || null); }} className="space-y-1.5 rounded-[20px] border border-dashed border-slate-300 bg-white p-4">
                        <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                          Student photo
                        </span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          onChange={(event) => setLeadPhotoFile(event.target.files?.[0] || null)}
                          className="mt-2 block w-full text-xs text-slate-500 file:mr-3 file:rounded-xl file:border-0 file:bg-violet-50 file:px-3 file:py-2 file:font-semibold file:text-violet-700"
                        />
                        {leadPhotoPreview ? <SafeImage src={leadPhotoPreview} alt="Selected student preview" className="mt-2 h-28 w-full rounded-xl object-cover" fallback={null} /> : null}
                        <span className="block truncate text-xs text-slate-500">{leadPhotoFile?.name || "Choose a clear identity photo from this device."}</span>
                      </label>
                      <label onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); setLeadIdProofFile(event.dataTransfer.files?.[0] || null); }} className="space-y-1.5 rounded-[20px] border border-dashed border-slate-300 bg-white p-4">
                        <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                          ID proof
                        </span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
                          onChange={(event) => setLeadIdProofFile(event.target.files?.[0] || null)}
                          className="mt-2 block w-full text-xs text-slate-500 file:mr-3 file:rounded-xl file:border-0 file:bg-violet-50 file:px-3 file:py-2 file:font-semibold file:text-violet-700"
                        />
                        <span className="block truncate text-xs text-slate-500">{leadIdProofFile?.name || "Choose an image or PDF. It uploads after the student record is created."}</span>
                      </label>
                    </div>
                    <div className="rounded-[20px] border border-violet-100 bg-violet-50/40 p-4">
                      <p className="text-xs font-semibold text-violet-700">
                        Ready to create
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Review fields in previous tabs then click Create
                        student. Only Full Name is required.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-100 px-6 py-4">
                <div className="flex items-center gap-2">
                  {createModalTab !== "identity" && (
                    <button
                      type="button"
                      onClick={() => {
                        const tabs = [
                          "identity",
                          "contact",
                          "address",
                          "proofs",
                        ] as const;
                        const idx = tabs.indexOf(createModalTab);
                        if (idx > 0) setCreateModalTab(tabs[idx - 1]);
                      }}
                      className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-slate-300"
                    >
                      ← Back
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={creatingLead}
                    onClick={() => {
                      setIsAddLeadModalOpen(false);
                      setCreateModalTab("identity");
                    }}
                    className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-500 transition hover:text-slate-700"
                  >
                    Cancel
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex gap-1">
                    {(
                      ["identity", "contact", "address", "proofs"] as const
                    ).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setCreateModalTab(tab)}
                        className={`h-1.5 rounded-full transition-all ${createModalTab === tab ? "w-5 bg-violet-500" : "w-1.5 bg-slate-200 hover:bg-slate-300"}`}
                      />
                    ))}
                  </div>
                  {createModalTab !== "proofs" ? (
                    <button
                      type="button"
                      onClick={() => {
                        const tabs = [
                          "identity",
                          "contact",
                          "address",
                          "proofs",
                        ] as const;
                        const idx = tabs.indexOf(createModalTab);
                        if (idx < tabs.length - 1)
                          setCreateModalTab(tabs[idx + 1]);
                      }}
                      className="rounded-2xl bg-violet-50 px-5 py-2.5 text-sm font-semibold text-violet-700 transition hover:bg-violet-100"
                    >
                      Next →
                    </button>
                  ) : null}
                  <button
                    type="submit"
                    disabled={creatingLead}
                    className="btn btn-primary min-w-[180px] justify-center rounded-2xl px-4 py-2.5 text-sm disabled:opacity-60"
                  >
                    {creatingLead ? (
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    {creatingLead ? "Saving..." : "Create student"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      ) : null}
      {assetLibraryKind ? (
        <div className="fixed inset-0 z-[120] grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setAssetLibraryKind(null); }}>
          <div className="w-full max-w-2xl rounded-[28px] bg-white p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div><h2 className="text-base font-bold text-slate-950">Choose from institute library</h2><p className="mt-1 text-xs text-slate-500">Only assets available to this institute are shown.</p></div>
              <button type="button" onClick={() => setAssetLibraryKind(null)} className="rounded-full border border-slate-200 px-3 py-1 text-xs">Close</button>
            </div>
            <OrganizationAssetPicker allowedKinds={assetLibraryKind === "idProof" ? ["image", "document"] : ["image"]} onSelect={(asset) => { if (asset) void handleStudentLibraryAsset(asset); }} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
