# Data Models & Entities

<!-- okf:generated:start -->
Distilled domain structures, entities, and database model contracts.

```mermaid
erDiagram
  CallChat {
    string ID
    ChatType Type
    []string Members
  }
  CallParticipant {
    string UserID
    ParticipantRole Role
  }
  CallInitiation {
    string ChatID
    string CallerUserID
    CallType CallType
    []CallParticipant Participants
    bool StartsActive
  }
  Member {
    string ID
  }
  Chat {
    string ID
    string Type
    bool CommentsEnabled
    *string CreatedBy
    []Member Members
  }
  Sender {
    string ID
    string Role
  }
  SendMessage {
    *string ReplyToMessageID
    *string ThreadRootMessageID
  }
  MessageCreated {
    string EventID
    string ChatID
    string MessageID
    map[string]any Payload
  }
  MessageNotification {
    string ChatID
    string ChatType
    *string ChatTitle
    string SenderID
    string SenderName
    string Preview
  }
  AccountPreferencesHandler {
    *featurepreferences.Service preferences
    string appURL
    func(*http.Request, decodeJSON
  }
  DeviceTokenPayload {
    string Token
  }
  AdminLogRecord {
    int64 ID
    time.Time Timestamp
    string Level
    int LevelNo
    string Logger
    string Message
  }
  AdminLogsDependencies {
    func(*stdhttp.Request) Authorize
    func() Records
  }
  NotificationProviderOperations {
    func(AdminActor) IsAdmin
    func(context.Context) Get
    func(context.Context, Set
  }
  AdminNotificationProviderHandler {
    NotificationProviderOperations operations
  }
  AdminHTTPError {
    int Status
    string Detail
  }
  AdminActor {
    FamilyID, ID,
  }
  DomainLinkPayload {
    string Domain
    *string APIDomain
  }
  AdminPublicAccessOperations {
    func(AdminActor) IsAdmin
    func(context.Context, Get
    func(context.Context, Update
    func(context.Context, Suggestions
    func(context.Context, Check
    func(context.Context, GetEncryption
  }
  AdminPublicAccessHandler {
    AdminPublicAccessOperations operations
  }
  CallRoutes {
    stdhttp.Handler GetICEServers
    stdhttp.Handler CreateSFUToken
    stdhttp.Handler StartTranscription
    stdhttp.Handler StopTranscription
    stdhttp.Handler GetTranscriptionStatus
    stdhttp.Handler GetTranscript
  }
  ChatCreateRequest {
    string UserID
    string Title
    []string MemberIDs
  }
  ChatUpdateRequest {
    *string Title
    *string Description
    *string MediaVisibility
    *string ChatPhotoFileID
    *bool CommentsEnabled
    *string PinPermission
  }
  ChatPreferencesRequest {
    *bool IsMuted
    *time.Time MutedUntil
    bool ClearMutedUntil
    *bool QuietHoursEnabled
    *string QuietHoursStart
    *string QuietHoursEnd
  }
  ChatMutationOperations {
    func(context.Context, Create
    func(context.Context, Update
    func(context.Context, AddMembers
    func(context.Context, Preferences
    func(error) StatusFor
    func(error) DetailFor
  }
```

## Model Catalog

### `CallChat`
_Source: `backend/internal/domain/call.go`_

| Field | Type |
| :--- | :--- |
| `ID` | `string` |
| `Type` | `ChatType` |
| `Members` | `[]string` |

### `CallParticipant`
_Source: `backend/internal/domain/call.go`_

| Field | Type |
| :--- | :--- |
| `UserID` | `string` |
| `Role` | `ParticipantRole` |

### `CallInitiation`
_Source: `backend/internal/domain/call.go`_

| Field | Type |
| :--- | :--- |
| `ChatID` | `string` |
| `CallerUserID` | `string` |
| `CallType` | `CallType` |
| `Participants` | `[]CallParticipant` |
| `StartsActive` | `bool` |

### `Member`
_Source: `backend/internal/domain/message.go`_

| Field | Type |
| :--- | :--- |
| `ID` | `string` |

### `Chat`
_Source: `backend/internal/domain/message.go`_

| Field | Type |
| :--- | :--- |
| `ID` | `string` |
| `Type` | `string` |
| `CommentsEnabled` | `bool` |
| `CreatedBy` | `*string` |
| `Members` | `[]Member` |

### `Sender`
_Source: `backend/internal/domain/message.go`_

| Field | Type |
| :--- | :--- |
| `ID` | `string` |
| `Role` | `string` |

### `SendMessage`
_Source: `backend/internal/domain/message.go`_

| Field | Type |
| :--- | :--- |
| `ReplyToMessageID` | `*string` |
| `ThreadRootMessageID` | `*string` |

### `MessageCreated`
_Source: `backend/internal/domain/message.go`_

| Field | Type |
| :--- | :--- |
| `EventID` | `string` |
| `ChatID` | `string` |
| `MessageID` | `string` |
| `Payload` | `map[string]any` |

### `MessageNotification`
_Source: `backend/internal/domain/message.go`_

| Field | Type |
| :--- | :--- |
| `ChatID` | `string` |
| `ChatType` | `string` |
| `ChatTitle` | `*string` |
| `SenderID` | `string` |
| `SenderName` | `string` |
| `Preview` | `string` |
| `MentionedUserIDs` | `[]string` |
| `NotifyInForeground` | `bool` |

### `AccountPreferencesHandler`
_Source: `backend/internal/transport/http/account_preferences_handler.go`_

| Field | Type |
| :--- | :--- |
| `preferences` | `*featurepreferences.Service` |
| `appURL` | `string` |
| `decodeJSON` | `func(*http.Request,` |

### `DeviceTokenPayload`
_Source: `backend/internal/transport/http/account_preferences_handler.go`_

| Field | Type |
| :--- | :--- |
| `Token` | `string` |

### `AdminLogRecord`
_Source: `backend/internal/transport/http/admin_logs.go`_

| Field | Type |
| :--- | :--- |
| `ID` | `int64` |
| `Timestamp` | `time.Time` |
| `Level` | `string` |
| `LevelNo` | `int` |
| `Logger` | `string` |
| `Message` | `string` |
| `Module` | `string` |
| `FunctionName` | `string` |
| `LineNo` | `int` |
| `Exception` | `*string` |

### `AdminLogsDependencies`
_Source: `backend/internal/transport/http/admin_logs.go`_

| Field | Type |
| :--- | :--- |
| `Authorize` | `func(*stdhttp.Request)` |
| `Records` | `func()` |

### `NotificationProviderOperations`
_Source: `backend/internal/transport/http/admin_notification_provider.go`_

| Field | Type |
| :--- | :--- |
| `IsAdmin` | `func(AdminActor)` |
| `Get` | `func(context.Context)` |
| `Set` | `func(context.Context,` |

### `AdminNotificationProviderHandler`
_Source: `backend/internal/transport/http/admin_notification_provider.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `NotificationProviderOperations` |

### `AdminHTTPError`
_Source: `backend/internal/transport/http/admin_public_access_handler.go`_

| Field | Type |
| :--- | :--- |
| `Status` | `int` |
| `Detail` | `string` |

### `AdminActor`
_Source: `backend/internal/transport/http/admin_public_access_handler.go`_

| Field | Type |
| :--- | :--- |
| `ID,` | `FamilyID,` |

### `DomainLinkPayload`
_Source: `backend/internal/transport/http/admin_public_access_handler.go`_

| Field | Type |
| :--- | :--- |
| `Domain` | `string` |
| `APIDomain` | `*string` |

### `AdminPublicAccessOperations`
_Source: `backend/internal/transport/http/admin_public_access_handler.go`_

| Field | Type |
| :--- | :--- |
| `IsAdmin` | `func(AdminActor)` |
| `Get` | `func(context.Context,` |
| `Update` | `func(context.Context,` |
| `Suggestions` | `func(context.Context,` |
| `Check` | `func(context.Context,` |
| `GetEncryption` | `func(context.Context,` |
| `UpdateEncryption` | `func(context.Context,` |
| `TunnelStatus` | `func(context.Context,` |
| `TunnelStart` | `func(context.Context,` |
| `TunnelStop` | `func(context.Context,` |
| `DomainLink` | `func(context.Context,` |
| `QuickStart` | `func(context.Context,` |
| `PublicIPQuickStart` | `func(context.Context,` |

### `AdminPublicAccessHandler`
_Source: `backend/internal/transport/http/admin_public_access_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `AdminPublicAccessOperations` |

### `CallRoutes`
_Source: `backend/internal/transport/http/call_routes.go`_

| Field | Type |
| :--- | :--- |
| `GetICEServers` | `stdhttp.Handler` |
| `CreateSFUToken` | `stdhttp.Handler` |
| `StartTranscription` | `stdhttp.Handler` |
| `StopTranscription` | `stdhttp.Handler` |
| `GetTranscriptionStatus` | `stdhttp.Handler` |
| `GetTranscript` | `stdhttp.Handler` |
| `RequestTranscriptionUpload` | `stdhttp.Handler` |
| `UploadAudioChunkData` | `stdhttp.Handler` |
| `CompleteTranscriptionUpload` | `stdhttp.Handler` |
| `UpdateTranscriptSegment` | `stdhttp.Handler` |
| `GetTranscriptArtifact` | `stdhttp.Handler` |
| `StartRecording` | `stdhttp.Handler` |
| `StopRecording` | `stdhttp.Handler` |
| `GetRecordingStatus` | `stdhttp.Handler` |
| `UploadRecording` | `stdhttp.Handler` |
| `FailRecording` | `stdhttp.Handler` |
| `TranscribeCaptions` | `stdhttp.Handler` |

### `ChatCreateRequest`
_Source: `backend/internal/transport/http/chat_mutation_handler.go`_

| Field | Type |
| :--- | :--- |
| `UserID` | `string` |
| `Title` | `string` |
| `MemberIDs` | `[]string` |

### `ChatUpdateRequest`
_Source: `backend/internal/transport/http/chat_mutation_handler.go`_

| Field | Type |
| :--- | :--- |
| `Title` | `*string` |
| `Description` | `*string` |
| `MediaVisibility` | `*string` |
| `ChatPhotoFileID` | `*string` |
| `CommentsEnabled` | `*bool` |
| `PinPermission` | `*string` |
| `MessageDelaySeconds` | `*int` |
| `AvatarMode` | `*string` |
| `AvatarSymbolID` | `*string` |
| `AvatarColorID` | `*string` |

### `ChatPreferencesRequest`
_Source: `backend/internal/transport/http/chat_mutation_handler.go`_

| Field | Type |
| :--- | :--- |
| `IsMuted` | `*bool` |
| `MutedUntil` | `*time.Time` |
| `ClearMutedUntil` | `bool` |
| `QuietHoursEnabled` | `*bool` |
| `QuietHoursStart` | `*string` |
| `QuietHoursEnd` | `*string` |
| `NotificationMode` | `*string` |
| `NotifySenderIDs` | `*[]string` |
| `AlwaysNotifyMentions` | `*bool` |
| `IsPinned` | `*bool` |
| `IsFavorite` | `*bool` |
| `WallpaperFileID` | `*string` |

### `ChatMutationOperations`
_Source: `backend/internal/transport/http/chat_mutation_handler.go`_

| Field | Type |
| :--- | :--- |
| `Create` | `func(context.Context,` |
| `Update` | `func(context.Context,` |
| `AddMembers` | `func(context.Context,` |
| `Preferences` | `func(context.Context,` |
| `StatusFor` | `func(error)` |
| `DetailFor` | `func(error)` |

### `ChatMutationHandler`
_Source: `backend/internal/transport/http/chat_mutation_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `ChatMutationOperations` |

### `ChatReadOperations`
_Source: `backend/internal/transport/http/chat_read_handlers.go`_

| Field | Type |
| :--- | :--- |
| `List` | `func(context.Context)` |
| `Get` | `func(context.Context,` |
| `IsMissing` | `func(error)` |
| `LogError` | `func(operation` |

### `ChatReadHandler`
_Source: `backend/internal/transport/http/chat_read_handlers.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `ChatReadOperations` |

### `ChatTransferOperations`
_Source: `backend/internal/transport/http/chat_transfer_handler.go`_

| Field | Type |
| :--- | :--- |
| `ExportSource` | `func(context.Context,` |
| `Import` | `func(context.Context,` |
| `StatusFor` | `func(error)` |
| `DetailFor` | `func(error)` |

### `ChatTransferHandler`
_Source: `backend/internal/transport/http/chat_transfer_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `ChatTransferOperations` |

### `CoreHandlerDependencies`
_Source: `backend/internal/transport/http/core_handlers.go`_

| Field | Type |
| :--- | :--- |
| `AppName` | `string` |
| `Environment` | `string` |
| `Version` | `string` |
| `DatabaseHealth` | `func(context.Context)` |
| `RedisHealth` | `func(context.Context)` |

### `CoreHandlers`
_Source: `backend/internal/transport/http/core_handlers.go`_

| Field | Type |
| :--- | :--- |
| `dependencies` | `CoreHandlerDependencies` |

### `CoreRoutes`
_Source: `backend/internal/transport/http/core_routes.go`_

| Field | Type |
| :--- | :--- |
| `AssetLinks` | `stdhttp.Handler` |
| `Health` | `stdhttp.Handler` |
| `HealthDB` | `stdhttp.Handler` |
| `HealthRedis` | `stdhttp.Handler` |
| `Sync` | `stdhttp.Handler` |
| `Manifest` | `stdhttp.Handler` |

### `DeviceLoginHandler`
_Source: `backend/internal/transport/http/device_login_handler.go`_

| Field | Type |
| :--- | :--- |
| `Request` | `func(context.Context,` |
| `Verify` | `func(context.Context,` |
| `ClientIP` | `func(*stdhttp.Request)` |
| `WriteSuccess` | `func(stdhttp.ResponseWriter,` |

### `FamilyMemberHandler`
_Source: `backend/internal/transport/http/family_member_handlers.go`_

| Field | Type |
| :--- | :--- |
| `List` | `func(context.Context)` |
| `Change` | `func(context.Context,` |
| `Remove` | `func(context.Context,` |
| `AdminDetails` | `func(context.Context,` |
| `BanIP` | `func(context.Context,` |
| `UnbanIP` | `func(context.Context,` |

### `Family`
_Source: `backend/internal/transport/http/family_read_handler.go`_

| Field | Type |
| :--- | :--- |
| `ID` | `string` |
| `Name` | `string` |
| `StorageLimitMB` | `*int64` |
| `MinimizedChatLayout` | `bool` |
| `DefaultMessageEncryptionProtocol` | `string` |
| `DefaultProfileVisibility` | `string` |
| `DefaultLastSeenVisibility` | `string` |
| `DefaultReadReceiptsEnabled` | `bool` |
| `DefaultNotificationSettings` | `string` |
| `TranslationEnabled` | `bool` |
| `CallRecordingEnabled` | `bool` |
| `AINotesEnabled` | `bool` |
| `VoiceTranscriptionEnabled` | `bool` |
| `ScreenShareBitrateKbps` | `int` |
| `CameraBitrateKbps` | `int` |
| `GroupCallScreenShareBitrateKbps` | `int` |
| `GroupCallCameraBitrateKbps` | `int` |
| `DMCallScreenShareBitrateKbps` | `int` |
| `DMCallCameraBitrateKbps` | `int` |
| `NavTabs` | `NavTabs` |

### `NavTabs`
_Source: `backend/internal/transport/http/family_read_handler.go`_

| Field | Type |
| :--- | :--- |
| `Chats` | `bool` |
| `Storage` | `bool` |
| `Plans` | `bool` |
| `Settings` | `bool` |

### `FamilyReadOperations`
_Source: `backend/internal/transport/http/family_read_handler.go`_

| Field | Type |
| :--- | :--- |
| `Load` | `func(context.Context,` |
| `IsNotFound` | `func(error)` |
| `LogError` | `func(operation` |

### `FamilyReadHandler`
_Source: `backend/internal/transport/http/family_read_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `FamilyReadOperations` |

### `FamilyRoutes`
_Source: `backend/internal/transport/http/family_routes.go`_

| Field | Type |
| :--- | :--- |
| `GetFamily` | `stdhttp.Handler` |
| `UpdateFamily` | `stdhttp.Handler` |
| `GetMembers` | `stdhttp.Handler` |
| `ListRoles` | `stdhttp.Handler` |
| `CreateRole` | `stdhttp.Handler` |
| `UpdateRole` | `stdhttp.Handler` |
| `DeleteRole` | `stdhttp.Handler` |
| `ChangeRole` | `stdhttp.Handler` |
| `RemoveMember` | `stdhttp.Handler` |
| `GetMemberAdminDetails` | `stdhttp.Handler` |
| `BanMemberIP` | `stdhttp.Handler` |
| `UnbanMemberIP` | `stdhttp.Handler` |
| `GetPlans` | `stdhttp.Handler` |
| `CreatePlan` | `stdhttp.Handler` |
| `RSVPToPlan` | `stdhttp.Handler` |

### `InviteRoutes`
_Source: `backend/internal/transport/http/family_routes.go`_

| Field | Type |
| :--- | :--- |
| `CreateInvite` | `stdhttp.Handler` |
| `PreviewInvite` | `stdhttp.Handler` |
| `AcceptInvite` | `stdhttp.Handler` |
| `PasskeyOptions` | `stdhttp.Handler` |
| `AcceptPasskey` | `stdhttp.Handler` |
| `DeleteInvite` | `stdhttp.Handler` |

### `FamilyUpdateRequest`
_Source: `backend/internal/transport/http/family_update_handler.go`_

| Field | Type |
| :--- | :--- |
| `Name` | `*string` |
| `StorageLimitMB` | `*int64` |
| `MinimizedChatLayout` | `*bool` |
| `DefaultProfileVisibility` | `*string` |
| `DefaultLastSeenVisibility` | `*string` |
| `DefaultReadReceiptsEnabled` | `*bool` |
| `DefaultNotificationSettings` | `*string` |
| `TranslationEnabled` | `*bool` |
| `CallRecordingEnabled` | `*bool` |
| `AINotesEnabled` | `*bool` |
| `VoiceTranscriptionEnabled` | `*bool` |
| `ScreenShareBitrateKbps` | `*int` |
| `CameraBitrateKbps` | `*int` |
| `GroupCallScreenShareBitrateKbps` | `*int` |
| `GroupCallCameraBitrateKbps` | `*int` |
| `DMCallScreenShareBitrateKbps` | `*int` |
| `DMCallCameraBitrateKbps` | `*int` |

### `FamilyUpdateActor`
_Source: `backend/internal/transport/http/family_update_handler.go`_

| Field | Type |
| :--- | :--- |
| `FamilyID` | `string` |
| `Role` | `string` |
| `Permissions` | `[]string` |

### `FamilyUpdateOperations`
_Source: `backend/internal/transport/http/family_update_handler.go`_

| Field | Type |
| :--- | :--- |
| `IsAdmin` | `func(FamilyUpdateActor)` |
| `IsOwner` | `func(FamilyUpdateActor)` |
| `Update` | `func(context.Context,` |
| `ValidVisibility` | `func(*string,` |
| `ValidNotificationSettings` | `func(string)` |

### `FamilyUpdateHandler`
_Source: `backend/internal/transport/http/family_update_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `FamilyUpdateOperations` |

### `FileAccessOperations`
_Source: `backend/internal/transport/http/file_access_handler.go`_

| Field | Type |
| :--- | :--- |
| `Create` | `func(context.Context,` |
| `StatusFor` | `func(error)` |
| `DetailFor` | `func(error)` |

### `FileAccessHandler`
_Source: `backend/internal/transport/http/file_access_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `FileAccessOperations` |

### `FileDelivery`
_Source: `backend/internal/transport/http/file_delivery_handler.go`_

| Field | Type |
| :--- | :--- |
| `Open` | `func()` |
| `ContentType` | `string` |
| `OriginalName` | `string` |
| `ETag` | `string` |
| `LastModified` | `time.Time` |

### `FileDeliveryOperations`
_Source: `backend/internal/transport/http/file_delivery_handler.go`_

| Field | Type |
| :--- | :--- |
| `Download` | `func(context.Context,` |
| `Thumbnail` | `func(context.Context,` |
| `StatusFor` | `func(error)` |
| `DetailFor` | `func(error)` |

### `FileDeliveryHandler`
_Source: `backend/internal/transport/http/file_delivery_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `FileDeliveryOperations` |

### `FileListItem`
_Source: `backend/internal/transport/http/file_list_handler.go`_

| Field | Type |
| :--- | :--- |
| `ID` | `string` |
| `FamilyID` | `string` |
| `UploadedBy` | `string` |
| `ChatID` | `*string` |
| `ChatTitle` | `*string` |
| `ChatType` | `*string` |
| `OriginMessageID` | `*string` |
| `AccessScope` | `string` |
| `StorageProvider` | `string` |
| `ThumbnailObjectKey` | `*string` |
| `OriginalName` | `string` |
| `MimeType` | `string` |
| `SizeBytes` | `int64` |
| `Checksum` | `*string` |
| `CreatedAt` | `time.Time` |
| `DeletedAt` | `*time.Time` |
| `IsFavorite` | `bool` |

### `FileListOperations`
_Source: `backend/internal/transport/http/file_list_handler.go`_

| Field | Type |
| :--- | :--- |
| `List` | `func(context.Context)` |

### `FileListHandler`
_Source: `backend/internal/transport/http/file_list_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `FileListOperations` |

### `FileMutationHandler`
_Source: `backend/internal/transport/http/file_mutation_handler.go`_

| Field | Type |
| :--- | :--- |
| `SetFavorite` | `func(context.Context,` |
| `Delete` | `func(context.Context,` |
| `StatusFor` | `func(error)` |
| `DetailFor` | `func(error)` |

### `ReserveDirectFileUploadRequest`
_Source: `backend/internal/transport/http/file_presenters.go`_

| Field | Type |
| :--- | :--- |
| `OriginalName` | `string` |
| `MimeType` | `string` |
| `SizeBytes` | `int64` |
| `Checksum` | `*string` |
| `ChatID` | `*string` |

### `DirectFileUploadResponse`
_Source: `backend/internal/transport/http/file_presenters.go`_

| Field | Type |
| :--- | :--- |
| `UploadID` | `string` |
| `FileID` | `string` |
| `State` | `string` |
| `UploadURL` | `*string` |
| `ExpiresAt` | `*time.Time` |
| `ExpectedMIME` | `string` |
| `ExpectedBytes` | `int64` |

### `DirectFileAccessResponse`
_Source: `backend/internal/transport/http/file_presenters.go`_

| Field | Type |
| :--- | :--- |
| `FileID` | `string` |
| `Revision` | `*string` |
| `URL` | `string` |
| `ExpiresAt` | `time.Time` |
| `MimeType` | `string` |
| `SizeBytes` | `int64` |
| `Checksum` | `*string` |

### `MediaPlaybackTokenResponse`
_Source: `backend/internal/transport/http/file_presenters.go`_

| Field | Type |
| :--- | :--- |
| `Token` | `string` |
| `ExpiresAt` | `time.Time` |

### `FileTranscriptResponse`
_Source: `backend/internal/transport/http/file_presenters.go`_

| Field | Type |
| :--- | :--- |
| `FileID` | `string` |
| `Text` | `string` |
| `Language` | `*string` |
| `Duration` | `*float64` |

### `DirectUploadReadOperations`
_Source: `backend/internal/transport/http/file_read_handler.go`_

| Field | Type |
| :--- | :--- |
| `Load` | `func(context.Context,` |

### `DirectUploadReadHandler`
_Source: `backend/internal/transport/http/file_read_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `DirectUploadReadOperations` |

### `FileDetailOperations`
_Source: `backend/internal/transport/http/file_read_handler.go`_

| Field | Type |
| :--- | :--- |
| `Get` | `func(context.Context,` |
| `StatusFor` | `func(error)` |
| `DetailFor` | `func(error)` |

### `FileDetailHandler`
_Source: `backend/internal/transport/http/file_read_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `FileDetailOperations` |

### `FileRoutes`
_Source: `backend/internal/transport/http/file_routes.go`_

| Field | Type |
| :--- | :--- |
| `Upload` | `stdhttp.Handler` |
| `ReserveDirectUpload` | `stdhttp.Handler` |
| `GetDirectUpload` | `stdhttp.Handler` |
| `CompleteDirectUpload` | `stdhttp.Handler` |
| `List` | `stdhttp.Handler` |
| `Get` | `stdhttp.Handler` |
| `CreateDirectAccess` | `stdhttp.Handler` |
| `Download` | `stdhttp.Handler` |
| `Thumbnail` | `stdhttp.Handler` |
| `CreatePlaybackToken` | `stdhttp.Handler` |
| `UpdatePreferences` | `stdhttp.Handler` |
| `Transcribe` | `stdhttp.Handler` |
| `GetTranscript` | `stdhttp.Handler` |
| `Delete` | `stdhttp.Handler` |
| `StreamMedia` | `stdhttp.Handler` |
| `Collections` | `stdhttp.Handler` |

### `FileTranscriptionHandler`
_Source: `backend/internal/transport/http/file_transcription_handler.go`_

| Field | Type |
| :--- | :--- |
| `Transcribe` | `func(context.Context,` |
| `Get` | `func(context.Context,` |

### `DirectUploadOperations`
_Source: `backend/internal/transport/http/file_upload_handler.go`_

| Field | Type |
| :--- | :--- |
| `Reserve` | `func(ctx` |
| `Complete` | `func(ctx` |

### `DirectUploadHandler`
_Source: `backend/internal/transport/http/file_upload_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `DirectUploadOperations` |

### `MultipartUploadInput`
_Source: `backend/internal/transport/http/file_upload_handler.go`_

| Field | Type |
| :--- | :--- |
| `Filename` | `string` |
| `ContentType` | `string` |
| `ChatID` | `string` |
| `Data` | `[]byte` |

### `FileUploadOperations`
_Source: `backend/internal/transport/http/file_upload_handler.go`_

| Field | Type |
| :--- | :--- |
| `Upload` | `func(ctx` |

### `FileUploadHandler`
_Source: `backend/internal/transport/http/file_upload_handler.go`_

| Field | Type |
| :--- | :--- |
| `maxUploadSizeBytes` | `int64` |
| `operations` | `FileUploadOperations` |

### `ICEServer`
_Source: `backend/internal/transport/http/ice_handler.go`_

| Field | Type |
| :--- | :--- |
| `URLs` | `[]string` |
| `Username` | `string` |
| `Credential` | `string` |

### `ICEServerResponse`
_Source: `backend/internal/transport/http/ice_handler.go`_

| Field | Type |
| :--- | :--- |
| `ICEServers` | `[]ICEServer` |

### `ICEServerActor`
_Source: `backend/internal/transport/http/ice_handler.go`_

| Field | Type |
| :--- | :--- |
| `UserID,` | `FamilyID` |

### `ICEServerOperations`
_Source: `backend/internal/transport/http/ice_handler.go`_

| Field | Type |
| :--- | :--- |
| `Resolve` | `func(context.Context,` |

### `ICEServerHandler`
_Source: `backend/internal/transport/http/ice_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `ICEServerOperations` |

### `IntelligenceOIDCAuthorizationRequest`
_Source: `backend/internal/transport/http/intelligence_oidc_handler.go`_

| Field | Type |
| :--- | :--- |
| `ResponseType` | `string` |
| `ClientID` | `string` |
| `RedirectURI` | `string` |
| `State` | `string` |
| `Nonce` | `string` |
| `CodeChallenge` | `string` |
| `CodeChallengeMethod` | `string` |

### `IntelligenceOIDCAuthorizationResult`
_Source: `backend/internal/transport/http/intelligence_oidc_handler.go`_

| Field | Type |
| :--- | :--- |
| `RedirectURI` | `string` |
| `Code` | `string` |
| `State` | `string` |

### `IntelligenceOIDCTokenResponse`
_Source: `backend/internal/transport/http/intelligence_oidc_handler.go`_

| Field | Type |
| :--- | :--- |
| `AccessToken` | `string` |
| `TokenType` | `string` |
| `ExpiresIn` | `int64` |
| `IDToken` | `string` |

### `IntelligenceOIDCOperations`
_Source: `backend/internal/transport/http/intelligence_oidc_handler.go`_

| Field | Type |
| :--- | :--- |
| `ValidateAuthorization` | `func(context.Context,` |
| `Authorize` | `func(context.Context,` |
| `AuthorizeBrowser` | `func(context.Context,` |
| `Exchange` | `func(context.Context,` |

### `IntelligenceOIDCHandlerConfig`
_Source: `backend/internal/transport/http/intelligence_oidc_handler.go`_

| Field | Type |
| :--- | :--- |
| `Enabled` | `bool` |
| `BrowserAppURL` | `string` |
| `Discovery` | `any` |
| `JWKS` | `any` |
| `Operations` | `IntelligenceOIDCOperations` |
| `Timeout` | `time.Duration` |

### `IntelligenceOIDCHandler`
_Source: `backend/internal/transport/http/intelligence_oidc_handler.go`_

| Field | Type |
| :--- | :--- |
| `config` | `IntelligenceOIDCHandlerConfig` |

### `IntelligenceSourceIdentity`
_Source: `backend/internal/transport/http/intelligence_source_handler.go`_

| Field | Type |
| :--- | :--- |
| `InstallationID` | `string` |
| `TenantID` | `string` |
| `ConnectionID` | `string` |
| `FamilyID` | `string` |
| `PrincipalUserID` | `string` |
| `ChatID` | `string` |
| `ScopeKind` | `string` |
| `InstallationEnabled` | `bool` |
| `ConnectionEnabled` | `bool` |

### `IntelligenceSourceEvent`
_Source: `backend/internal/transport/http/intelligence_source_handler.go`_

| Field | Type |
| :--- | :--- |
| `SchemaVersion` | `string` |
| `EventID` | `string` |
| `TenantID` | `string` |
| `ConnectionID` | `string` |
| `ResourceID` | `string` |
| `RevisionID` | `string` |
| `OrderToken` | `string` |
| `SourceSequence` | `*int64` |
| `ContainerID` | `string` |
| `ObservedAt` | `time.Time` |
| `Kind` | `string` |
| `PolicyRefs` | `[]string` |
| `Tombstone` | `bool` |

### `IntelligenceSourceEventPage`
_Source: `backend/internal/transport/http/intelligence_source_handler.go`_

| Field | Type |
| :--- | :--- |
| `Events` | `[]IntelligenceSourceEvent` |
| `NextCursor` | `string` |
| `HasMore` | `bool` |

### `IntelligenceResourceSnapshot`
_Source: `backend/internal/transport/http/intelligence_source_handler.go`_

| Field | Type |
| :--- | :--- |
| `TenantID` | `string` |
| `ConnectionID` | `string` |
| `ResourceID` | `string` |
| `RevisionID` | `string` |
| `ContentRevisionID` | `string` |
| `MetadataRevisionID` | `string` |
| `ObservedAt` | `time.Time` |
| `Content` | `string` |
| `Metadata` | `map[string]any` |

### `IntelligenceAuthorizationDecision`
_Source: `backend/internal/transport/http/intelligence_source_handler.go`_

| Field | Type |
| :--- | :--- |
| `TenantID` | `string` |
| `ResourceID` | `string` |
| `Operation` | `string` |
| `Allowed` | `bool` |
| `DecidedAt` | `time.Time` |
| `PolicyRevision` | `string` |

### `IntelligenceTextLocator`
_Source: `backend/internal/transport/http/intelligence_source_handler.go`_

| Field | Type |
| :--- | :--- |
| `Kind` | `string` |
| `Start` | `int` |
| `End` | `int` |

### `IntelligenceCitationResolution`
_Source: `backend/internal/transport/http/intelligence_source_handler.go`_

| Field | Type |
| :--- | :--- |
| `SourceReference` | `map[string]any` |
| `RevisionID` | `string` |
| `Excerpt` | `string` |

### `IntelligenceSourceAuditRecord`
_Source: `backend/internal/transport/http/intelligence_source_handler.go`_

| Field | Type |
| :--- | :--- |
| `InstallationID` | `string` |
| `ConnectionID` | `string` |
| `Route` | `string` |
| `Result` | `string` |
| `RequestID` | `string` |

### `IntelligenceSourceOperations`
_Source: `backend/internal/transport/http/intelligence_source_handler.go`_

| Field | Type |
| :--- | :--- |
| `Events` | `func(context.Context,` |
| `Snapshot` | `func(context.Context,` |
| `Authorize` | `func(context.Context,` |
| `ResolveCitation` | `func(context.Context,` |

### `IntelligenceSourceHandlerConfig`
_Source: `backend/internal/transport/http/intelligence_source_handler.go`_

| Field | Type |
| :--- | :--- |
| `Enabled` | `bool` |
| `Authenticate` | `func(context.Context,` |
| `Operations` | `IntelligenceSourceOperations` |
| `Audit` | `func(context.Context,` |
| `Limit` | `func(context.Context,` |
| `Timeout` | `time.Duration` |
| `MaxBodyBytes` | `int64` |

### `IntelligenceSourceHandler`
_Source: `backend/internal/transport/http/intelligence_source_handler.go`_

| Field | Type |
| :--- | :--- |
| `config` | `IntelligenceSourceHandlerConfig` |

### `IntelligenceSourceV2ConsentPrincipal`
_Source: `backend/internal/transport/http/intelligence_source_v2_consent_handler.go`_

| Field | Type |
| :--- | :--- |
| `UserID` | `string` |
| `FamilyID` | `string` |

### `IntelligenceSourceV2ConsentParameters`
_Source: `backend/internal/transport/http/intelligence_source_v2_consent_handler.go`_

| Field | Type |
| :--- | :--- |
| `ResponseType` | `string` |
| `ClientID` | `string` |
| `RedirectURI` | `string` |
| `State` | `string` |
| `CodeChallenge` | `string` |
| `CodeChallengeMethod` | `string` |

### `IntelligenceSourceV2ConsentChat`
_Source: `backend/internal/transport/http/intelligence_source_v2_consent_handler.go`_

| Field | Type |
| :--- | :--- |
| `ID` | `string` |
| `Title` | `string` |
| `Type` | `string` |

### `IntelligenceSourceV2ConsentOffer`
_Source: `backend/internal/transport/http/intelligence_source_v2_consent_handler.go`_

| Field | Type |
| :--- | :--- |
| `ClientID` | `string` |
| `RedirectURI` | `string` |
| `State` | `string` |
| `Chats` | `[]IntelligenceSourceV2ConsentChat` |
| `SpaceScopeAvailable` | `bool` |
| `Grants` | `map[string]bool` |

### `IntelligenceSourceV2ConsentRequest`
_Source: `backend/internal/transport/http/intelligence_source_v2_consent_handler.go`_

| Field | Type |
| :--- | :--- |
| `ScopeKind` | `string` |
| `ChatID` | `string` |
| `ConfirmSpaceAccess` | `bool` |
| `Grants` | `map[string]bool` |

### `IntelligenceSourceV2ConsentRedirect`
_Source: `backend/internal/transport/http/intelligence_source_v2_consent_handler.go`_

| Field | Type |
| :--- | :--- |
| `RedirectURI` | `string` |
| `Code` | `string` |
| `State` | `string` |

### `IntelligenceBrowserSessionRequest`
_Source: `backend/internal/transport/http/intelligence_source_v2_consent_handler.go`_

| Field | Type |
| :--- | :--- |
| `Flow` | `string` |
| `ResponseType` | `string` |
| `ClientID` | `string` |
| `RedirectURI` | `string` |
| `State` | `string` |
| `Nonce` | `string` |
| `CodeChallenge` | `string` |
| `CodeChallengeMethod` | `string` |
| `ScopeKind` | `string` |
| `ChatID` | `string` |
| `ConfirmSpaceAccess` | `bool` |
| `Grants` | `map[string]bool` |

### `IntelligenceBrowserSessionTicket`
_Source: `backend/internal/transport/http/intelligence_source_v2_consent_handler.go`_

| Field | Type |
| :--- | :--- |
| `Value` | `string` |
| `ExpiresIn` | `int64` |

### `IntelligenceSourceV2ConnectionSummary`
_Source: `backend/internal/transport/http/intelligence_source_v2_consent_handler.go`_

| Field | Type |
| :--- | :--- |
| `ID` | `string` |
| `ScopeKind` | `string` |
| `ChatID` | `string` |
| `ChatTitle` | `string` |
| `Grants` | `map[string]bool` |
| `CreatedAt` | `time.Time` |
| `ExpiresAt` | `time.Time` |
| `RevokedAt` | `*time.Time` |

### `IntelligenceSourceV2CredentialResponse`
_Source: `backend/internal/transport/http/intelligence_source_v2_consent_handler.go`_

| Field | Type |
| :--- | :--- |
| `ConnectionID` | `string` |
| `ScopeKind` | `string` |
| `ScopeID` | `string` |
| `ChatID` | `string` |
| `SourceCredential` | `string` |
| `TokenType` | `string` |
| `ExpiresIn` | `int64` |
| `Grants` | `map[string]bool` |

### `IntelligenceSourceV2ConsentOperations`
_Source: `backend/internal/transport/http/intelligence_source_v2_consent_handler.go`_

| Field | Type |
| :--- | :--- |
| `Offer` | `func(context.Context,` |
| `Authorize` | `func(context.Context,` |
| `CreateBrowserSession` | `func(context.Context,` |
| `AuthorizeBrowser` | `func(context.Context,` |
| `Exchange` | `func(context.Context,` |
| `Rotate` | `func(context.Context,` |
| `Revoke` | `func(context.Context,` |
| `ListConnections` | `func(context.Context,` |

### `IntelligenceSourceV2ConsentHandlerConfig`
_Source: `backend/internal/transport/http/intelligence_source_v2_consent_handler.go`_

| Field | Type |
| :--- | :--- |
| `Authenticate` | `func(*stdhttp.Request)` |
| `Operations` | `IntelligenceSourceV2ConsentOperations` |
| `BrowserAppURL` | `string` |
| `Timeout` | `time.Duration` |

### `IntelligenceSourceV2ConsentHandler`
_Source: `backend/internal/transport/http/intelligence_source_v2_consent_handler.go`_

| Field | Type |
| :--- | :--- |
| `config` | `IntelligenceSourceV2ConsentHandlerConfig` |

### `IntelligenceSourceV2DecisionScope`
_Source: `backend/internal/transport/http/intelligence_source_v2_handler.go`_

| Field | Type |
| :--- | :--- |
| `Kind` | `string` |
| `ResourceID` | `string` |

### `IntelligenceSourceV2AuthorizationDecision`
_Source: `backend/internal/transport/http/intelligence_source_v2_handler.go`_

| Field | Type |
| :--- | :--- |
| `SchemaVersion` | `string` |
| `TenantID` | `string` |
| `ConnectionID` | `string` |
| `PrincipalID` | `string` |
| `ResourceID` | `string` |
| `Operation` | `string` |
| `Allowed` | `bool` |
| `Scope` | `IntelligenceSourceV2DecisionScope` |
| `PolicyRevision` | `string` |
| `DecidedAt` | `time.Time` |
| `ValidUntil` | `time.Time` |

### `IntelligenceSourceV2CitationResolution`
_Source: `backend/internal/transport/http/intelligence_source_v2_handler.go`_

| Field | Type |
| :--- | :--- |
| `RevisionID` | `string` |
| `SourceReference` | `map[string]any` |
| `Excerpt` | `string` |

### `IntelligenceSourceV2Event`
_Source: `backend/internal/transport/http/intelligence_source_v2_handler.go`_

| Field | Type |
| :--- | :--- |
| `SchemaVersion` | `string` |
| `EventID` | `string` |
| `TenantID` | `string` |
| `ConnectionID` | `string` |
| `PrincipalID` | `string` |
| `ResourceID` | `string` |
| `RevisionID` | `string` |
| `OrderToken` | `string` |
| `SourceSequence` | `int64` |
| `ContainerID` | `string` |
| `ObservedAt` | `time.Time` |
| `Kind` | `string` |
| `PolicyRefs` | `[]string` |
| `Tombstone` | `bool` |
| `Origin` | `string` |
| `OperationID` | `string` |

### `IntelligenceSourceV2EventPage`
_Source: `backend/internal/transport/http/intelligence_source_v2_handler.go`_

| Field | Type |
| :--- | :--- |
| `SchemaVersion` | `string` |
| `Events` | `[]IntelligenceSourceV2Event` |
| `NextCursor` | `string` |
| `HasMore` | `bool` |

### `IntelligenceSourceV2EventFence`
_Source: `backend/internal/transport/http/intelligence_source_v2_handler.go`_

| Field | Type |
| :--- | :--- |
| `SchemaVersion` | `string` |
| `EventCursor` | `string` |
| `FenceSequence` | `int64` |

### `IntelligenceSourceV2ReplyResult`
_Source: `backend/internal/transport/http/intelligence_source_v2_handler.go`_

| Field | Type |
| :--- | :--- |
| `MessageID` | `string` |
| `OperationID` | `string` |
| `Origin` | `string` |

### `IntelligenceSourceV2ResourceSnapshot`
_Source: `backend/internal/transport/http/intelligence_source_v2_handler.go`_

| Field | Type |
| :--- | :--- |
| `SchemaVersion` | `string` |
| `TenantID` | `string` |
| `ConnectionID` | `string` |
| `PrincipalID` | `string` |
| `ResourceID` | `string` |
| `RevisionID` | `string` |
| `ContentRevisionID` | `string` |
| `MetadataRevisionID` | `string` |
| `ObservedAt` | `time.Time` |
| `Content` | `string` |
| `Metadata` | `map[string]any` |

### `IntelligenceSourceV2BackfillStart`
_Source: `backend/internal/transport/http/intelligence_source_v2_handler.go`_

| Field | Type |
| :--- | :--- |
| `SchemaVersion` | `string` |
| `BackfillID` | `string` |
| `SnapshotCursor` | `string` |
| `ScopeReset` | `bool` |

### `IntelligenceSourceV2SnapshotPage`
_Source: `backend/internal/transport/http/intelligence_source_v2_handler.go`_

| Field | Type |
| :--- | :--- |
| `SchemaVersion` | `string` |
| `Snapshots` | `[]IntelligenceSourceV2ResourceSnapshot` |
| `NextSnapshotCursor` | `string` |
| `HasMore` | `bool` |
| `FenceCursor` | `string` |

### `IntelligenceSourceV2AuditRecord`
_Source: `backend/internal/transport/http/intelligence_source_v2_handler.go`_

| Field | Type |
| :--- | :--- |
| `InstallationID` | `string` |
| `ConnectionID` | `string` |
| `Route` | `string` |
| `Result` | `string` |

### `IntelligenceSourceV2Operations`
_Source: `backend/internal/transport/http/intelligence_source_v2_handler.go`_

| Field | Type |
| :--- | :--- |
| `Authorize` | `func(context.Context,` |
| `StartBackfill` | `func(context.Context,` |
| `BackfillSnapshots` | `func(context.Context,` |
| `Events` | `func(context.Context,` |
| `EventFence` | `func(context.Context,` |
| `Snapshot` | `func(context.Context,` |
| `ResolveCitation` | `func(context.Context,` |
| `Reply` | `func(context.Context,` |

### `IntelligenceSourceV2HandlerConfig`
_Source: `backend/internal/transport/http/intelligence_source_v2_handler.go`_

| Field | Type |
| :--- | :--- |
| `Enabled` | `bool` |
| `Authenticate` | `func(context.Context,` |
| `Operations` | `IntelligenceSourceV2Operations` |
| `Audit` | `func(context.Context,` |
| `Limit` | `func(context.Context,` |
| `Timeout` | `time.Duration` |
| `MaxBodyBytes` | `int64` |
| `Now` | `func()` |

### `IntelligenceSourceV2Handler`
_Source: `backend/internal/transport/http/intelligence_source_v2_handler.go`_

| Field | Type |
| :--- | :--- |
| `config` | `IntelligenceSourceV2HandlerConfig` |

### `InviteCreateRequest`
_Source: `backend/internal/transport/http/invite_handlers.go`_

| Field | Type |
| :--- | :--- |
| `Role` | `string` |
| `ExpiresInHours` | `*int` |
| `MaxUses` | `*int` |

### `InviteCreateResponse`
_Source: `backend/internal/transport/http/invite_handlers.go`_

| Field | Type |
| :--- | :--- |
| `InviteURL` | `string` |
| `Invite` | `any` |

### `InviteAcceptRequest`
_Source: `backend/internal/transport/http/invite_handlers.go`_

| Field | Type |
| :--- | :--- |
| `Nickname` | `string` |
| `Username` | `string` |
| `Password` | `string` |
| `DisplayName` | `string` |

### `InviteCreateHandler`
_Source: `backend/internal/transport/http/invite_handlers.go`_

| Field | Type |
| :--- | :--- |
| `IsAdmin` | `func()` |
| `IsValidRole` | `func(string)` |
| `Create` | `func(context.Context,` |

### `InviteAcceptHandler`
_Source: `backend/internal/transport/http/invite_handlers.go`_

| Field | Type |
| :--- | :--- |
| `ClientIP` | `func(*stdhttp.Request)` |
| `Accept` | `func(ctx` |
| `WriteSuccess` | `func(stdhttp.ResponseWriter,` |

### `InviteDeleteHandler`
_Source: `backend/internal/transport/http/invite_handlers.go`_

| Field | Type |
| :--- | :--- |
| `IsAdmin` | `func()` |
| `Revoke` | `func(context.Context,` |

### `InvitePreviewHandler`
_Source: `backend/internal/transport/http/invite_preview_handler.go`_

| Field | Type |
| :--- | :--- |
| `Find` | `func(context.Context,` |

### `LoginHandler`
_Source: `backend/internal/transport/http/login_handler.go`_

| Field | Type |
| :--- | :--- |
| `Authenticate` | `func(context.Context,` |
| `ClientIP` | `func(*stdhttp.Request)` |
| `WriteSuccess` | `func(stdhttp.ResponseWriter,` |

### `LogoutOperations`
_Source: `backend/internal/transport/http/logout_handler.go`_

| Field | Type |
| :--- | :--- |
| `RefreshCookieName` | `string` |
| `Revoke` | `func(context.Context,` |
| `ClearCookie` | `func(stdhttp.ResponseWriter,` |

### `LogoutHandler`
_Source: `backend/internal/transport/http/logout_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `LogoutOperations` |

### `ManifestHandler`
_Source: `backend/internal/transport/http/manifest_handler.go`_

| Field | Type |
| :--- | :--- |
| `cfg` | `config.Config` |
| `registry` | `*plugins.PluginRegistry` |

### `MCPConnectorCreatePayload`
_Source: `backend/internal/transport/http/mcp_connector_admin_handler.go`_

| Field | Type |
| :--- | :--- |
| `Name` | `string` |
| `Provider` | `string` |
| `Alias` | `string` |
| `AuthMode` | `string` |
| `AllowedChatIDs` | `[]string` |
| `Permissions` | `map[string]bool` |
| `MaxHistoryMessages` | `*int` |

### `MCPConnectorUpdatePayload`
_Source: `backend/internal/transport/http/mcp_connector_admin_handler.go`_

| Field | Type |
| :--- | :--- |
| `Name` | `*string` |
| `Alias` | `*string` |
| `AuthMode` | `*string` |
| `AllowedChatIDs` | `*[]string` |
| `Permissions` | `map[string]bool` |
| `MaxHistoryMessages` | `*int` |
| `Enabled` | `*bool` |

### `MCPConnectorAdminOperations`
_Source: `backend/internal/transport/http/mcp_connector_admin_handler.go`_

| Field | Type |
| :--- | :--- |
| `IsAdmin` | `func(AdminActor)` |
| `Create` | `func(context.Context,` |
| `Update` | `func(context.Context,` |
| `RegenerateToken` | `func(context.Context,` |
| `Revoke` | `func(context.Context,` |
| `ListAudit` | `func(context.Context,` |

### `MCPConnectorAdminHandler`
_Source: `backend/internal/transport/http/mcp_connector_admin_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `MCPConnectorAdminOperations` |

### `MCPConnectorReadOperations`
_Source: `backend/internal/transport/http/mcp_connector_read_handlers.go`_

| Field | Type |
| :--- | :--- |
| `IsAdmin` | `func()` |
| `List` | `func(context.Context)` |
| `Get` | `func(context.Context,` |

### `MCPConnectorReadHandler`
_Source: `backend/internal/transport/http/mcp_connector_read_handlers.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `MCPConnectorReadOperations` |

### `MediaPlaybackToken`
_Source: `backend/internal/transport/http/media_handler.go`_

| Field | Type |
| :--- | :--- |
| `Token` | `string` |
| `ExpiresAt` | `time.Time` |

### `MediaStream`
_Source: `backend/internal/transport/http/media_handler.go`_

| Field | Type |
| :--- | :--- |
| `Reader` | `io.ReadSeekCloser` |
| `ContentType,` | `OriginalName` |
| `Attachment` | `bool` |
| `ModifiedAt` | `time.Time` |

### `MediaOperations`
_Source: `backend/internal/transport/http/media_handler.go`_

| Field | Type |
| :--- | :--- |
| `Mint` | `func(context.Context,` |
| `Open` | `func(context.Context,` |
| `StatusFor` | `func(error)` |
| `DetailFor` | `func(error)` |

### `MediaHandler`
_Source: `backend/internal/transport/http/media_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `MediaOperations` |

### `MessageHandlerOperations`
_Source: `backend/internal/transport/http/message_handlers.go`_

| Field | Type |
| :--- | :--- |
| `Get` | `func(context.Context,` |
| `Attach` | `func(context.Context,` |
| `Forward` | `func(context.Context,` |
| `Archive` | `func(context.Context,` |
| `GetArchive` | `func(context.Context)` |
| `React` | `func(context.Context,` |
| `Edit` | `func(context.Context,` |
| `Delete` | `func(context.Context,` |
| `StatusFor` | `func(error)` |
| `DetailFor` | `func(error)` |

### `MessageHandler`
_Source: `backend/internal/transport/http/message_handlers.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `MessageHandlerOperations` |

### `MessageHistoryOperations`
_Source: `backend/internal/transport/http/message_history_handler.go`_

| Field | Type |
| :--- | :--- |
| `List` | `func(context.Context,` |
| `StatusFor` | `func(error)` |

### `MessageHistoryHandler`
_Source: `backend/internal/transport/http/message_history_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `MessageHistoryOperations` |

### `MessageReadOperations`
_Source: `backend/internal/transport/http/message_read_handler.go`_

| Field | Type |
| :--- | :--- |
| `Mark` | `func(context.Context,` |
| `IsMissing` | `func(error)` |
| `Error` | `func(error)` |
| `Published` | `func(context.Context,` |

### `MessageReadHandler`
_Source: `backend/internal/transport/http/message_read_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `MessageReadOperations` |

### `MessageSendRequest`
_Source: `backend/internal/transport/http/message_send_handler.go`_

| Field | Type |
| :--- | :--- |
| `Type` | `string` |
| `Content` | `*string` |
| `FileIDs` | `[]string` |
| `ReplyToMessageID` | `*string` |
| `ThreadRootMessageID` | `*string` |
| `EncryptionProtocol` | `*string` |
| `Ciphertext` | `*string` |
| `Nonce` | `*string` |
| `KeyVersion` | `*int` |
| `EncryptionMetadata` | `*string` |
| `MentionedUserIDs` | `[]string` |
| `AttachmentsPending` | `bool` |
| `CollectionID` | `*string` |

### `MessageSendOperations`
_Source: `backend/internal/transport/http/message_send_handler.go`_

| Field | Type |
| :--- | :--- |
| `Send` | `func(context.Context,` |
| `StatusFor` | `func(error)` |
| `DetailFor` | `func(error)` |

### `MessageSendHandler`
_Source: `backend/internal/transport/http/message_send_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `MessageSendOperations` |

### `PasswordChangeHandler`
_Source: `backend/internal/transport/http/password_handler.go`_

| Field | Type |
| :--- | :--- |
| `RefreshCookieName` | `string` |
| `Change` | `func(context.Context,` |

### `PasswordChangeRequest`
_Source: `backend/internal/transport/http/password_handler.go`_

| Field | Type |
| :--- | :--- |
| `CurrentPassword` | `string` |
| `NewPassword` | `string` |

### `PinOperations`
_Source: `backend/internal/transport/http/pin_handlers.go`_

| Field | Type |
| :--- | :--- |
| `Pin` | `func(context.Context,` |
| `Unpin` | `func(context.Context,` |
| `List` | `func(context.Context,` |
| `StatusFor` | `func(error)` |
| `DetailFor` | `func(error)` |

### `PinHandler`
_Source: `backend/internal/transport/http/pin_handlers.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `PinOperations` |

### `PlanActor`
_Source: `backend/internal/transport/http/plan_http_handler.go`_

| Field | Type |
| :--- | :--- |
| `ID` | `string` |
| `FamilyID` | `string` |
| `Role` | `string` |

### `PlanHTTPHandler`
_Source: `backend/internal/transport/http/plan_http_handler.go`_

| Field | Type |
| :--- | :--- |
| `plans` | `*featureplans.Service` |
| `decodeJSON` | `func(*http.Request,` |
| `emit` | `func(context.Context,` |

### `CreatePlanPayload`
_Source: `backend/internal/transport/http/plan_http_handler.go`_

| Field | Type |
| :--- | :--- |
| `Title` | `string` |
| `Notes` | `*string` |
| `Location` | `*string` |
| `StartsAt` | `time.Time` |
| `EndsAt` | `time.Time` |
| `AllDay` | `bool` |
| `TimeZone` | `string` |
| `Recurrence` | `*string` |
| `AttendeeIDs` | `[]string` |
| `SourceChatID` | `*string` |

### `PlanRSVPPayload`
_Source: `backend/internal/transport/http/plan_http_handler.go`_

| Field | Type |
| :--- | :--- |
| `Status` | `string` |

### `Member`
_Source: `backend/internal/transport/http/presenter/chat.go`_

| Field | Type |
| :--- | :--- |
| `ID` | `string` |
| `DisplayName` | `string` |
| `Username` | `string` |
| `Role` | `string` |
| `PublicKey` | `*string` |
| `ProfilePhoto` | `any` |
| `AvatarMode` | `*string` |
| `AvatarSymbolID` | `*string` |
| `AvatarColorID` | `*string` |
| `IsOnline` | `bool` |
| `LastSeenAt` | `*time.Time` |
| `LastSeenVisibility` | `string` |

### `ProfileUpdateRequest`
_Source: `backend/internal/transport/http/profile_update_handler.go`_

| Field | Type |
| :--- | :--- |
| `DisplayName` | `*string` |
| `ProfileVisibility` | `*string` |
| `DirectMessagePermission` | `*string` |
| `Email` | `*string` |
| `AvatarMode` | `*string` |

### `ProfileUpdateHandler`
_Source: `backend/internal/transport/http/profile_update_handler.go`_

| Field | Type |
| :--- | :--- |
| `Validate` | `func(context.Context,` |
| `Update` | `func(context.Context,` |

### `RefreshOperations`
_Source: `backend/internal/transport/http/refresh_handler.go`_

| Field | Type |
| :--- | :--- |
| `RefreshCookieName` | `string` |
| `Rotate` | `func(context.Context,` |
| `ClientIP` | `func(*stdhttp.Request)` |
| `ClearCookie` | `func(stdhttp.ResponseWriter,` |
| `WriteSuccess` | `func(stdhttp.ResponseWriter,` |

### `RefreshHandler`
_Source: `backend/internal/transport/http/refresh_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `RefreshOperations` |

### `RoleActor`
_Source: `backend/internal/transport/http/role_handlers.go`_

| Field | Type |
| :--- | :--- |
| `FamilyID` | `string` |
| `Owner` | `bool` |
| `Permissions` | `[]string` |

### `RolePublic`
_Source: `backend/internal/transport/http/role_handlers.go`_

| Field | Type |
| :--- | :--- |
| `ID` | `string` |
| `Name` | `string` |
| `Description` | `string` |
| `Permissions` | `[]string` |
| `IsDefault` | `bool` |
| `MemberCount` | `int` |

### `RoleOperations`
_Source: `backend/internal/transport/http/role_handlers.go`_

| Field | Type |
| :--- | :--- |
| `List` | `func(context.Context,` |
| `Get` | `func(context.Context,` |
| `Create` | `func(context.Context,` |
| `Update` | `func(context.Context,` |
| `DeleteReplacingMembers` | `func(context.Context,` |
| `NewID` | `func()` |
| `Now` | `func()` |
| `LogError` | `func(operation` |

### `RoleHandler`
_Source: `backend/internal/transport/http/role_handlers.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `RoleOperations` |

### `Config`
_Source: `backend/internal/transport/http/server.go`_

| Field | Type |
| :--- | :--- |
| `Address` | `string` |
| `ReadHeaderTimeout` | `time.Duration` |

### `SetupRequest`
_Source: `backend/internal/transport/http/setup_handler.go`_

| Field | Type |
| :--- | :--- |
| `FamilyName` | `string` |
| `Nickname` | `string` |
| `Username` | `string` |
| `Password` | `string` |
| `DisplayName` | `string` |
| `InviteToken` | `string` |

### `SetupHandler`
_Source: `backend/internal/transport/http/setup_handler.go`_

| Field | Type |
| :--- | :--- |
| `Process` | `func(context.Context,` |
| `ClientIP` | `func(*stdhttp.Request)` |
| `WriteSuccess` | `func(stdhttp.ResponseWriter,` |

### `SetupStatus`
_Source: `backend/internal/transport/http/setup_status_handler.go`_

| Field | Type |
| :--- | :--- |
| `ActiveUserCount` | `int` |
| `FamilyName` | `*string` |

### `SetupStatusOperations`
_Source: `backend/internal/transport/http/setup_status_handler.go`_

| Field | Type |
| :--- | :--- |
| `Load` | `func(context.Context)` |
| `NavTabs` | `func()` |
| `LogError` | `func(operation` |

### `SetupStatusResponse`
_Source: `backend/internal/transport/http/setup_status_handler.go`_

| Field | Type |
| :--- | :--- |
| `SetupRequired` | `bool` |
| `SetupComplete` | `bool` |
| `FamilyName` | `*string` |
| `NavTabs` | `any` |

### `SetupStatusHandler`
_Source: `backend/internal/transport/http/setup_status_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `SetupStatusOperations` |

### `SFUTokenActor`
_Source: `backend/internal/transport/http/sfu_handler.go`_

| Field | Type |
| :--- | :--- |
| `ID` | `string` |
| `DisplayName` | `string` |

### `SFUTokenOperations`
_Source: `backend/internal/transport/http/sfu_handler.go`_

| Field | Type |
| :--- | :--- |
| `IsSFUConfigured` | `func()` |
| `CreateToken` | `func(ctx` |

### `SFUTokenHandler`
_Source: `backend/internal/transport/http/sfu_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `SFUTokenOperations` |

### `SyncEventResponse`
_Source: `backend/internal/transport/http/sync_handler.go`_

| Field | Type |
| :--- | :--- |
| `Sequence` | `int64` |
| `EventID` | `string` |
| `Type` | `string` |
| `Version` | `int` |
| `AggregateType` | `string` |
| `AggregateID` | `string` |
| `Payload` | `json.RawMessage` |
| `OccurredAt` | `time.Time` |

### `SyncResponse`
_Source: `backend/internal/transport/http/sync_handler.go`_

| Field | Type |
| :--- | :--- |
| `Events` | `[]SyncEventResponse` |
| `NextCursor` | `*string` |
| `HasMore` | `bool` |

### `SyncOperations`
_Source: `backend/internal/transport/http/sync_handler.go`_

| Field | Type |
| :--- | :--- |
| `Page` | `func(context.Context,` |
| `InvalidCursor` | `error` |
| `InvalidLimit` | `error` |
| `LogFailure` | `func(error)` |

### `SyncHandler`
_Source: `backend/internal/transport/http/sync_handler.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `SyncOperations` |

### `TranscriptionActor`
_Source: `backend/internal/transport/http/transcription_handlers.go`_

| Field | Type |
| :--- | :--- |
| `ID` | `string` |
| `FamilyID` | `string` |
| `Role` | `string` |
| `DisplayName` | `string` |

### `TranscriptionCall`
_Source: `backend/internal/transport/http/transcription_handlers.go`_

| Field | Type |
| :--- | :--- |
| `ID` | `string` |
| `ChatID` | `string` |
| `CallerID` | `string` |

### `TranscriptionOperations`
_Source: `backend/internal/transport/http/transcription_handlers.go`_

| Field | Type |
| :--- | :--- |
| `CallByRoom` | `func(string)` |
| `IsParticipant` | `func(TranscriptionCall,` |
| `CanAccessChat` | `func(string,` |
| `IsAdministrator` | `func(string)` |
| `Latest` | `func(context.Context,` |
| `Transcript` | `func(context.Context,` |
| `UpdateSegment` | `func(context.Context,` |
| `ArtifactDownload` | `func(context.Context,` |
| `Start` | `func(ctx` |
| `Stop` | `func(ctx` |
| `RequestUpload` | `func(ctx` |
| `UploadData` | `func(ctx` |
| `CompleteUpload` | `func(ctx` |

### `TranscriptionHandler`
_Source: `backend/internal/transport/http/transcription_handlers.go`_

| Field | Type |
| :--- | :--- |
| `operations` | `TranscriptionOperations` |

### `TranscriptionSessionResponse`
_Source: `backend/internal/transport/http/transcription_presenter.go`_

| Field | Type |
| :--- | :--- |
| `ID` | `string` |
| `CallID` | `string` |
| `InitiatedBy` | `string` |
| `Status` | `transcription.SessionStatus` |
| `Provider` | `string` |
| `ProviderModel` | `string` |
| `StartedAt` | `*time.Time` |
| `StoppedAt` | `*time.Time` |
| `CompletedAt` | `*time.Time` |
| `SubmittedAudioMs` | `int64` |
| `EstimatedCostUSD` | `*float64` |
| `DetectedLanguages` | `[]string` |
| `FailureCode` | `*string` |
| `FailureMessage` | `*string` |
| `CreatedAt` | `time.Time` |

### `TranscriptSegmentResponse`
_Source: `backend/internal/transport/http/transcription_presenter.go`_

| Field | Type |
| :--- | :--- |
| `ID` | `string` |
| `CallID` | `string` |
| `SessionID` | `string` |
| `ParticipantID` | `string` |
| `ParticipantName` | `string` |
| `StartMs` | `int64` |
| `EndMs` | `int64` |
| `ExactText` | `string` |
| `CleanedText` | `*string` |
| `DetectedLanguage` | `*string` |
| `Confidence` | `*float64` |

### `TranscriptSummaryResponse`
_Source: `backend/internal/transport/http/transcription_presenter.go`_

| Field | Type |
| :--- | :--- |
| `Summary` | `string` |
| `Decisions` | `[]transcription.DecisionItem` |
| `ActionItems` | `[]transcription.ActionItem` |
| `OpenQuestions` | `[]transcription.OpenQuestion` |

### `TranscriptResponse`
_Source: `backend/internal/transport/http/transcription_presenter.go`_

| Field | Type |
| :--- | :--- |
| `Session` | `TranscriptionSessionResponse` |
| `Segments` | `[]TranscriptSegmentResponse` |
| `Summary` | `*TranscriptSummaryResponse` |

### `UploadAudioChunkRequest`
_Source: `backend/internal/transport/http/transcription_presenter.go`_

| Field | Type |
| :--- | :--- |
| `SessionID` | `string` |
| `ParticipantID` | `string` |
| `Sequence` | `int` |
| `Container` | `string` |
| `CallStartMs` | `int64` |
| `CallEndMs` | `int64` |
| `DurationMs` | `int64` |
| `ClientVADScore` | `float64` |

### `UploadAudioChunkResponse`
_Source: `backend/internal/transport/http/transcription_presenter.go`_

| Field | Type |
| :--- | :--- |
| `ChunkID` | `string` |
| `UploadURL` | `string` |
| `ObjectKey` | `string` |
| `ExpiresAt` | `string` |

### `CompleteAudioUploadRequest`
_Source: `backend/internal/transport/http/transcription_presenter.go`_

| Field | Type |
| :--- | :--- |
| `Checksum` | `string` |
| `SizeBytes` | `int64` |

### `ConnectArtifacts`
_Source: `backend/internal/transport/mcp/connect_artifacts.go`_

| Field | Type |
| :--- | :--- |
| `URL` | `string` |
| `CLICommand` | `string` |
| `SetupPrompt` | `string` |

### `ChatSummary`
_Source: `backend/internal/transport/mcp/list_chats.go`_

| Field | Type |
| :--- | :--- |
| `ID` | `string` |
| `Type` | `string` |
| `Title` | `string` |

### `Config`
_Source: `backend/internal/transport/mcp/server.go`_

| Field | Type |
| :--- | :--- |
| `Name` | `string` |
| `Version` | `string` |
| `Endpoint` | `string` |
| `Register` | `func(*mcpserver.MCPServer)` |
| `BridgeContext` | `func(context.Context)` |

### `ToolHandlers`
_Source: `backend/internal/transport/mcp/tools.go`_

| Field | Type |
| :--- | :--- |
| `ConnectionStatus` | `func(context.Context,` |
| `ListChats` | `ListChats` |
| `GetChatHistory` | `func(context.Context,` |
| `SearchMessages` | `func(context.Context,` |
| `SendMessage` | `func(context.Context,` |
| `EditMessage` | `func(context.Context,` |
| `DeleteMessage` | `func(context.Context,` |
| `AddReaction` | `func(context.Context,` |
| `RemoveReaction` | `func(context.Context,` |
| `ForwardMessage` | `func(context.Context,` |
| `PinMessage` | `func(context.Context,` |
| `UnpinMessage` | `func(context.Context,` |
| `ListChatFiles` | `func(context.Context,` |
| `GetDownloadLink` | `func(context.Context,` |

### `MessageBrokerDependencies`
_Source: `backend/internal/transport/realtime/broker.go`_

| Field | Type |
| :--- | :--- |
| `Members` | `func(chatID` |
| `Online` | `func(userID` |
| `Emit` | `EmitToUser` |
| `Seen` | `func(eventID` |

### `SocketLifecycleHandlers`
_Source: `backend/internal/transport/realtime/events.go`_

| Field | Type |
| :--- | :--- |
| `Authenticate` | `func(map[string]string)` |
| `Connect` | `func(*socketio.Socket)` |

### `CoreEventHandlers`
_Source: `backend/internal/transport/realtime/events.go`_

| Field | Type |
| :--- | :--- |
| `Disconnect` | `func(*socketio.EventPayload)` |
| `HealthPing` | `func(*socketio.EventPayload)` |
| `AppState` | `func(*socketio.EventPayload)` |
| `MessageSend` | `func(*socketio.EventPayload)` |
| `MessageRead` | `func(*socketio.EventPayload)` |
| `TypingStart` | `func(*socketio.EventPayload)` |
| `TypingStop` | `func(*socketio.EventPayload)` |

### `CallEventHandlers`
_Source: `backend/internal/transport/realtime/events.go`_

| Field | Type |
| :--- | :--- |
| `Start` | `func(*socketio.EventPayload)` |
| `Join` | `func(*socketio.EventPayload)` |
| `Invite` | `func(*socketio.EventPayload)` |
| `Accept` | `func(*socketio.EventPayload)` |
| `Decline` | `func(*socketio.EventPayload)` |
| `Cancel` | `func(*socketio.EventPayload)` |
| `Leave` | `func(*socketio.EventPayload)` |
| `End` | `func(*socketio.EventPayload)` |
| `Signal` | `func(*socketio.EventPayload)` |

### `CallActor`
_Source: `backend/internal/transport/realtime/events.go`_

| Field | Type |
| :--- | :--- |
| `UserID` | `string` |
| `SocketID` | `string` |

### `CallbackCallCoordinator`
_Source: `backend/internal/transport/realtime/events.go`_

| Field | Type |
| :--- | :--- |
| `Start,` | `Join,` |

### `CallStartRequest`
_Source: `backend/internal/transport/realtime/payload.go`_

| Field | Type |
| :--- | :--- |
| `ChatID` | `string` |
| `CallType` | `string` |
| `InviteUserIDs` | `[]string` |

### `CallActionRequest`
_Source: `backend/internal/transport/realtime/payload.go`_

| Field | Type |
| :--- | :--- |
| `ChatID` | `string` |
| `RoomID` | `string` |

### `CallInviteRequest`
_Source: `backend/internal/transport/realtime/payload.go`_

| Field | Type |
| :--- | :--- |
| `ChatID` | `string` |
| `RoomID` | `string` |
| `InviteUserIDs` | `[]string` |

### `CallSignalRequest`
_Source: `backend/internal/transport/realtime/payload.go`_

| Field | Type |
| :--- | :--- |
| `ChatID` | `string` |
| `RoomID` | `string` |
| `TargetUserID` | `*string` |
| `Data` | `map[string]any` |

### `MessageSendRequest`
_Source: `backend/internal/transport/realtime/payload.go`_

| Field | Type |
| :--- | :--- |
| `ChatID` | `string` |
| `Content` | `*string` |
| `ReplyToMessageID` | `*string` |
| `ThreadRootMessageID` | `*string` |
| `FileIDs` | `[]string` |
| `ClientMessageID` | `*string` |
| `EncryptionProtocol` | `*string` |
| `Ciphertext` | `*string` |
| `Nonce` | `*string` |
| `KeyVersion` | `*int` |
| `EncryptionMetadata` | `*string` |
| `MentionedUserIDs` | `[]string` |

### `MessageReadRequest`
_Source: `backend/internal/transport/realtime/payload.go`_

| Field | Type |
| :--- | :--- |
| `MessageID` | `string` |
| `ChatID` | `*string` |

### `TypingRequest`
_Source: `backend/internal/transport/realtime/payload.go`_

| Field | Type |
| :--- | :--- |
| `ChatID` | `string` |

### `AppStateRequest`
_Source: `backend/internal/transport/realtime/payload.go`_

| Field | Type |
| :--- | :--- |
| `Foreground` | `bool` |
| `ActiveChatID` | `string` |

<!-- okf:generated:end -->
