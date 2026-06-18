# Nexora Tools & Ecosystem Map

Nexora is an institute operating ecosystem: content creation, teaching, publishing, CRM, staff operations, communication, analytics, and eventually physical AI/robotic assistance should feel connected as one system.

## Naming System

Use these terms consistently:

- **Ecosystem**: Complete Nexora product family across web apps, mobile apps, desktop apps, AI services, and physical AI.
- **Suite**: A major product area, for example Institute Suite.
- **Tool / Workspace**: A usable module inside a suite, for example Question Extractor or Media Studio.
- **Workflow**: A step-by-step job inside a tool, for example PDF upload -> AI extraction -> review -> export.
- **Engine**: Backend intelligence or processing layer, for example Extraction Engine, PDF Renderer, RAG Index.
- **Connector**: External integration, for example YouTube, WhatsApp, Telegram, Meta, X.
- **Document / Asset**: Reusable output saved by the system, for example question set, slide deck, image, video draft, transcript, board snapshot.

## Current Product Layers

### 1. Dashboard / Workspace Command Deck

Purpose: Main institute command center.

Features:

- Quick launch for Question Extractor, Slides Workspace, Media Studio, Library Stack.
- Workspace metrics: PDFs, generated today, slides, media, library items.
- Live system status: database, PDF rendering, extraction engine, RAG index, storage, server load.
- Activity overview and output velocity.
- Recent documents.

Interrelation:

- Pulls from Documents, Stats, Library, Slides, and Media outputs.
- Acts as entry point for all daily workflows.

### 2. Institute Suite Command Hub

Purpose: Main tool hub for institute operations.

Current tool categories:

- **Capture Layer**: Extract and structure source material.
- **Creative Layer**: Turn structured material into slides, media, and visuals.
- **Publishing Layer**: Push content to social and live platforms.
- **Operations Layer**: Manage students, staff, conversations, and campaigns.
- **Knowledge Layer**: Store and reuse books/references.
- **Review Layer**: Annotate, inspect, and refine content.

Features:

- Tool grid with Live/Beta status.
- Category rail.
- Quick launch.
- Recent workspace documents.
- Document filters, search, sort, assignment.
- Tool access based on organization permissions.

Interrelation:

- All tools share saved documents/assets.
- Output from one tool should become input for another.
- Access is controlled by organization/user permissions.

## Current Tools / Workspaces

### 1. Question Extractor

Status: Live  
Layer: Capture  
Route: `/content-studio/extractor`

Core features:

- Upload PDFs and images.
- Page gallery and page review.
- AI extraction of questions.
- Structured question editor.
- Rich content editor.
- Bilingual Hindi/English output.
- Question types: MCQ, Fill in the Blank, Match Column, True/False, Assertion/Reason, Numerical, Short Answer, Long Answer.
- Diagram crop support.
- Chemistry-aware extraction expectation: formulas/structures should not be treated as normal diagrams unless they are actual diagrams.
- Subject/page context support for better AI extraction.
- Confidence and source tracking.
- Save extracted documents.

Important workflows:

- PDF/Image upload -> page selection -> AI extraction -> review/edit -> save.
- Saved question set -> exam paper PDF/doc export.
- Saved question set -> slides generation.
- Saved question set -> YouTube polls.
- Saved question set -> Library/knowledge reuse.

Interrelated with:

- Slides Workspace for deck generation.
- Exam/PDF generator for final papers.
- Library for reference-backed extraction.
- Whiteboard for review/annotation.
- YouTube Workspace for polls.
- Media Studio for thumbnails/creatives from extracted content.

### 2. Slides Workspace

Status: Live  
Layer: Creative  
Route: `/content-studio/slides`

Core features:

- Load saved extractor documents.
- Preview decks in HD.
- Build custom slide templates.
- Export slides as PDFs.
- AI design dock.
- Diagram rendering in slides.
- Need high-quality diagram placement, full diagram visibility, background removal/transparent assets, and font color control.

Important workflows:

- Question set -> slide deck.
- Slide preview -> theme tuning -> export PDF.
- Diagram/image asset -> background removal -> slide placement.

Interrelated with:

- Question Extractor as primary content source.
- Media Studio for visuals/thumbnails.
- Whiteboard for teaching/annotation.
- YouTube/streaming tools for lecture content.

### 3. Media Studio

Status: Beta  
Layer: Creative  
Route: `/content-studio/media`

Core features:

- Generate institute-ready visuals.
- Generate image/video drafts from text or references.
- Brand-aware media generation.
- Saved media history/gallery.
- Campaign asset generation.
- Thumbnail/poster/banner/social creative generation.

Planned/expected workflows:

- Question/topic -> thumbnail.
- Lecture topic -> reel/post creative.
- Saved media -> Instagram/Facebook/X/YouTube publishing.
- Brand profile -> consistent visual style.

Interrelated with:

- Slides Workspace for slide visuals.
- YouTube Workspace for thumbnails and broadcast assets.
- Instagram/Facebook/X for publishing.
- Library/RAG for knowledge-backed creatives.

### 4. Media Scheduler

Status: Beta/Supporting workflow  
Layer: Publishing / Creative Ops  
Route: `/content-studio/media/scheduler`

Core features:

- Plan posts/assets in calendar view.
- Schedule campaigns.
- Track planned vs published items.

Interrelated with:

- Media Studio as asset source.
- Social workspaces as publishing destinations.
- Staff/task workflows for content approval.

### 5. YouTube Workspace

Status: Beta  
Layer: Publishing  
Route: `/content-studio/youtube`

Core features:

- Connect YouTube channel.
- Review live streams.
- Launch Hindi poll sequences from extracted documents.
- YouTube comment workspace.
- Poll command workspace.

Sub-workflows:

- **Poll Command**: Question Extractor -> selected questions -> live poll sequence.
- **Comment Desk**: Fetch comments -> AI reply suggestion -> publish/reply.
- **Live/Stream Control**: Connect stream metadata and classroom content.

Interrelated with:

- Question Extractor for polls/questions.
- Media Studio for thumbnails and banners.
- Streaming/Recording App for live classes.
- Call/Transcript/CRM for post-class summaries.

### 6. WhatsApp Workspace

Status: Beta  
Layer: Automation  
Route: `/content-studio/whatsapp`

Core features:

- Connect WhatsApp Business / Meta Cloud.
- Live inbox.
- Template campaigns.
- Conversation and campaign logs.
- Send text/media payloads.

Planned/expected workflows:

- Student/parent inquiry -> conversation timeline.
- Campaign -> selected leads/students/parents.
- Follow-up reminders.
- Teacher/student/parent summaries.

Interrelated with:

- Students Hub for lead/student records.
- Staff Members for owner assignment.
- Media Studio for campaign creatives.
- Call Management for communication history.
- Task engine for follow-ups.

### 7. Telegram Workspace

Status: Beta  
Layer: Automation  
Route: `/content-studio/telegram`

Core features:

- Connect Telegram bot.
- Manage channel/group targets.
- Review bot activity.
- Send text, image, video payloads.
- Target decks for broadcast.

Interrelated with:

- Media Studio for assets.
- Question Extractor/Slides for educational content.
- Campaign/task workflows for scheduled broadcasts.

### 8. Instagram Workspace

Status: Beta  
Layer: Publishing  
Route: `/content-studio/instagram`

Core features:

- Meta Graph credential connection.
- Feed sync.
- Publish generated assets.
- Reels/feed support expectation.

Interrelated with:

- Media Studio as primary creative source.
- Media Scheduler for planned posts.
- Brand profile for consistent content.
- Comment/reply AI roadmap.

### 9. Facebook Workspace

Status: Beta  
Layer: Publishing  
Route: `/content-studio/facebook`

Core features:

- Facebook page publishing.
- Recent page posts.
- Photo/media upload.
- Campaign drops.

Interrelated with:

- Media Studio and Scheduler.
- WhatsApp/Meta ecosystem.
- Brand and campaign analytics.

### 10. X Workspace

Status: Beta  
Layer: Publishing  
Route: `/content-studio/x`

Core features:

- Connect X app credentials.
- Review recent timeline.
- Publish text/media posts.

Interrelated with:

- Media Studio for creatives.
- Scheduler for posting cadence.
- Campaign analytics.

### 11. Students Hub

Status: Live  
Layer: Operations  
Route: `/content-studio/students`

Core features:

- Student/lead pipeline.
- Lead acquisition to enrollment tracking.
- Conversation histories.
- Lead confidence.
- Student records and activity.

Planned/expected workflows:

- Inquiry -> lead -> follow-up -> enrollment.
- Parent/student conversation timeline.
- Fees/assets/conversation linkage.
- Teacher/student summary context.

Interrelated with:

- WhatsApp/Call Management for communications.
- Staff Members for assignment.
- Task engine for follow-ups.
- School/Student/Parent app for user-facing access.
- Timetable/classes for academic tracking.

### 12. Staff Members

Status: Live  
Layer: Operations  
Route: `/content-studio/members`

Core features:

- Staff directory.
- Roles/designations.
- Profile management.
- Access/permission management.

Planned/expected workflows:

- Assign documents/tasks to staff.
- Teacher timetable.
- Absent teacher replacement workflow.
- Staff-wise performance/activity.

Interrelated with:

- Students Hub for counselors/owners.
- Question/Slides docs for assignment.
- Org tools/access permissions.
- Timetable and task engine.

### 13. Library Stack

Status: Live  
Layer: Knowledge  
Route: `/books`

Core features:

- Upload/browse books and references.
- Searchable knowledge.
- Prepare question sets.
- Prepare topic sets.
- Reopen reusable references.

Interrelated with:

- Question Extractor for reference-backed extraction.
- Slides Workspace for topic slides.
- RAG Index for semantic retrieval.
- Media Studio for factual creative generation.

### 14. Whiteboard

Status: Live  
Layer: Review / Teaching  
Route: `/whiteboard`

Core features:

- Saved board sessions.
- Annotate document pages.
- Autosave boards.
- Export board state.
- Teaching/review canvas.

Planned/expected workflows:

- Teacher opens slide/question -> annotate live.
- Board session -> saved teaching asset.
- Board recording -> lecture clip.

Interrelated with:

- Slides Workspace.
- Question Extractor.
- Streaming/Recording App.
- Smart Board App.

## Organization / Admin Tools

### My Org / Organization Console

Routes:

- `/org`
- `/org/profile`
- `/org/members`
- `/org/tools`

Features:

- Institution overview.
- Business/institution profile.
- Members management.
- Tool access control.
- Workspace documents/library counts.

Interrelated with:

- Every tool through organization identity, permissions, branding, and usage limits.

### Admin Dashboard

Routes:

- `/admin/dashboard`
- `/admin/workspaces`
- `/admin/users`

Features:

- Platform analytics.
- Institutes/workspaces management.
- Users management.
- System health/status.
- Tool access assignment.

Interrelated with:

- SaaS/platform-level control across institutes.

### Profile / Reports

Routes:

- `/profile`

Features:

- User profile.
- Access settings.
- Report-style entry in nav for workspace admins.

Interrelated with:

- Staff/member identity and permissions.

## Shared Core Engines

### Extraction Engine

Purpose: Convert PDFs/images into structured content.

Responsibilities:

- OCR/vision extraction.
- Subject-aware prompting.
- Page-wise extraction.
- Question type detection.
- Diagram/formula handling.
- Confidence/source metadata.

Used by:

- Question Extractor.
- Slides Workspace.
- Exam export.
- YouTube polls.
- Library/topic preparation.

### PDF / Document Renderer

Purpose: Produce high-quality PDFs/docs.

Responsibilities:

- Exam paper without answers.
- Exam paper with answers.
- Bilingual formatting.
- Diagram placement.
- Page-break control.
- Font consistency.
- Question overflow handling.

Used by:

- Question Extractor export.
- Slides export.
- Library/topic output.

### RAG / Knowledge Index

Purpose: Make uploaded books, PDFs, and institute knowledge searchable and reusable.

Responsibilities:

- Index books/references.
- Retrieve context for AI generation.
- Support question/topic generation.
- Support media/script generation.

Used by:

- Library.
- Question Extractor.
- Media Studio.
- Future teacher/student AI assistants.

### Media Generation Engine

Purpose: Generate visual and video-ready assets.

Responsibilities:

- Image generation.
- Thumbnail/poster/banner generation.
- Social captions.
- Brand-aware prompts.
- Saved media history.

Used by:

- Media Studio.
- YouTube/Instagram/Facebook/X.
- Future streaming/clip editor.

### Communication Engine

Purpose: Centralize conversations across channels.

Responsibilities:

- WhatsApp conversations.
- Telegram broadcasts.
- YouTube comments.
- Future call transcripts.
- Timeline summaries.

Used by:

- Students Hub.
- Staff task workflows.
- Parent/student/teacher summaries.

### Task / Follow-up Engine

Purpose: Convert conversations/events into assigned work.

Responsibilities:

- Follow-up creation.
- Staff/teacher assignment.
- Due dates and completion.
- Escalation.
- Teacher absence replacement.

Used by:

- Students Hub.
- Staff Members.
- WhatsApp/Call workflows.
- Timetable/classes.

### Auth / Permissions Engine

Purpose: Control who can access what.

Current permission keys:

- `pdf-to-pdf` = Institute Suite / extraction/slides/student/staff base access.
- `media-studio` = Media and social publishing tools.
- `library` = Library Stack.
- `whiteboard` = Whiteboard.

Used by:

- Navbar.
- Command palette.
- Tool hub.
- Org/Admin access controls.

## Discussed Ecosystem Apps / Roadmap

### Teacher App

Purpose: Teacher daily operating app.

Expected features:

- Timetable.
- Class schedule.
- Assigned tasks.
- Student summaries.
- Parent/student communication timeline.
- Content assigned by institute.
- Attendance/absence updates.
- Lecture assets, slides, board sessions.

Connects with:

- Staff Members.
- Students Hub.
- Timetable/classes.
- Question Extractor/Slides.
- Call/Communication summaries.

### School App / Student & Parent App

Purpose: Student and parent-facing app.

Expected features:

- Classes and announcements.
- Study material.
- Homework/tasks.
- Fee/status info.
- Parent-teacher communication.
- Student progress summaries.
- Notifications.

Connects with:

- Students Hub.
- Library.
- WhatsApp/communication engine.
- Teacher App.
- Timetable/classes.

### Streaming & Recording App

Purpose: OBS-like Nexora-owned streaming/recording tool.

Expected features:

- Live class streaming.
- Screen/camera/audio capture.
- Recording.
- Scene/layout management.
- Clip generation.
- Lecture publishing.

Connects with:

- YouTube Workspace.
- Slides Workspace.
- Whiteboard.
- Media Studio.
- Future AI clip editor.

### Smart Board App

Purpose: Teaching board experience for classrooms.

Expected features:

- Touch/pen annotation.
- Open slides/questions.
- Record board sessions.
- Export board snapshots.
- Sync with teacher/class.

Connects with:

- Whiteboard.
- Slides Workspace.
- Streaming/Recording App.
- Teacher App.

### Call Management App

Purpose: Manage institute calls and convert them into useful summaries/tasks.

Expected features:

- Call recording.
- Transcription.
- AI summary.
- Timeline per teacher/student/parent.
- Follow-up/task creation.
- Concern/person-wise owner assignment.

Connects with:

- Students Hub.
- Staff Members.
- Task engine.
- WhatsApp/communication engine.
- Teacher/parent/student summaries.

### Timetable & Classes Module

Purpose: Academic scheduling and class operations.

Expected features:

- Teacher timetable.
- Class timetable.
- Substitute/replacement handling.
- Absent teacher workflow.
- Class streamlining.
- Task creation by teacher/person/class.

Connects with:

- Teacher App.
- Staff Members.
- Students Hub.
- Smart Board/Streaming.
- Task engine.

### AI Social Presence Manager

Purpose: Full online presence handling for educators/institutes.

Expected features:

- YouTube thumbnails.
- Captions for all platforms.
- Comment replies.
- Polls.
- Post ideas.
- Reels/shorts prompts.
- Campaign calendar.

Connects with:

- Media Studio.
- YouTube/Instagram/Facebook/X.
- Media Scheduler.
- Library/RAG.

### Physical AI / Robot Layer

Purpose: Future on-ground AI assistant for institutes, schools, coachings, and educators.

Expected features:

- Help staff fix workflow issues.
- Shoot clips.
- Assist recording.
- Help create/edit/publish videos.
- Classroom/institute workflow support.
- Physical guidance and automation.

Connects with:

- Teacher App.
- Smart Board App.
- Streaming/Recording App.
- Task engine.
- Media Studio.
- Communication summaries.

## Core Data Objects

These objects should become shared across the ecosystem:

- Organization / Institute
- User / Member / Role
- Student / Parent
- Teacher / Staff
- Lead
- Class / Batch / Course
- Timetable Slot
- Task / Follow-up
- Conversation
- Call Recording / Transcript
- Document
- Question Set
- Question
- Diagram / Image Asset
- Slide Deck
- Whiteboard Session
- Media Asset
- Social Post
- Campaign
- Book / Reference
- AI Summary
- Permission / Tool Access

## Main End-to-End Flows

### Content Creation Flow

PDF/book/image -> Question Extractor -> structured questions -> review/edit -> save -> exam PDF/doc, slides, YouTube polls, library reuse.

### Teaching Flow

Question set/topic -> Slides Workspace -> Smart Board/Whiteboard -> Streaming/Recording -> saved lecture/clip -> Media Studio -> YouTube/social publishing.

### Publishing Flow

Media Studio -> Scheduler -> YouTube/Instagram/Facebook/X/Telegram/WhatsApp -> comments/replies/polls -> analytics.

### Student Operations Flow

Lead/student inquiry -> WhatsApp/call -> transcript/summary -> Students Hub -> assigned staff/teacher -> follow-up task -> enrollment/class/timetable.

### Staff Operations Flow

Staff member -> role/access -> timetable -> assigned documents/tasks -> class/session output -> performance/activity summary.

### Knowledge Flow

Book/reference -> Library -> RAG Index -> question/topic/media/script generation -> reused across suite.

## Priority Buckets

### Already Present / Current

- Dashboard
- Institute Suite Hub
- Question Extractor
- Slides Workspace
- Media Studio
- YouTube Workspace
- WhatsApp Workspace
- Telegram Workspace
- Instagram Workspace
- Facebook Workspace
- X Workspace
- Students Hub
- Staff Members
- Library
- Whiteboard
- Org console
- Admin dashboard
- Command palette

### Needs Polishing / Strengthening

- PDF/doc export quality.
- Page-break control for exam papers.
- Chemistry formula/structure extraction.
- Diagram crop quality and slide placement.
- Database reliability/fetching states.
- Consistent UI theme across all pages.
- Global auth/access UX.

### Roadmap / Ecosystem Expansion

- Teacher App.
- Student/Parent/School App.
- Streaming/Recording App.
- Smart Board App.
- Call Management App.
- Timetable/classes module.
- Task/follow-up engine.
- AI social presence manager.
- Physical AI/robot layer.

