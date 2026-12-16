// Generated from haejwo-docs openapi.yaml v1.15.1 (commit 9ba101983ff0be46a484edfb2d8a038d885429b0). Do not edit.
import type { Contract } from '../contract-types';
import type { OperationId } from './types';

export const contract: Contract<OperationId> = {
  "operations": {
    "getMyNickname": {
      "method": "GET",
      "path": "/me/nickname",
      "summary": "getMyNickname",
      "pathParams": [],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/Nickname"
      },
      "uiErrorAction": ""
    },
    "lookupReviewer": {
      "method": "GET",
      "path": "/reviewers/lookup",
      "summary": "lookupReviewer",
      "pathParams": [],
      "queryParams": [
        {
          "name": "nickname",
          "in": "query",
          "required": true,
          "schema": {
            "type": "string",
            "minLength": 2,
            "maxLength": 30
          }
        }
      ],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/ReviewerLookup"
      },
      "uiErrorAction": "429는 Retry-After 이후 다시 시도하고, 503은 제한 저장소의 일시 장애로 구분해 안내한다."
    },
    "listOpsSupportTickets": {
      "method": "GET",
      "path": "/ops/support/tickets",
      "summary": "listOpsSupportTickets",
      "pathParams": [],
      "queryParams": [
        {
          "name": "cursor",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string",
            "description": "인증 요청 위조 방지 검증 값. 외부 OAuth 인증 코드. 인증 후 이동할 허용된 서비스 내부 주소. 사유"
          },
          "description": "다음 목록 조회 시작 위치"
        },
        {
          "name": "limit",
          "in": "query",
          "required": false,
          "schema": {
            "type": "integer",
            "minimum": 1,
            "maximum": 100,
            "default": 20
          },
          "description": "한 번에 조회할 항목 수"
        }
      ],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/SupportList"
      },
      "uiErrorAction": ""
    },
    "getOpsSupportTicket": {
      "method": "GET",
      "path": "/ops/support/tickets/{ticket_id}",
      "summary": "getOpsSupportTicket",
      "pathParams": [
        "ticket_id"
      ],
      "queryParams": [
        {
          "name": "purpose",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string",
            "enum": [
              "team_creation"
            ]
          },
          "description": "팀 생성 신청 처리 시 작성자 UUID 조회 목적"
        }
      ],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/OpsSupportTicket"
      },
      "uiErrorAction": ""
    },
    "createOpsSupportReply": {
      "method": "POST",
      "path": "/ops/support/tickets/{ticket_id}/replies",
      "summary": "createOpsSupportReply",
      "pathParams": [
        "ticket_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/SupportReplyInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/SupportReply"
      },
      "uiErrorAction": ""
    },
    "startOpsGoogleLogin": {
      "method": "POST",
      "path": "/ops/auth/google/start",
      "summary": "startOpsGoogleLogin",
      "pathParams": [],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/Redirect"
      },
      "uiErrorAction": ""
    },
    "logoutOps": {
      "method": "POST",
      "path": "/ops/auth/logout",
      "summary": "logoutOps",
      "pathParams": [],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/Empty"
      },
      "uiErrorAction": ""
    },
    "logout": {
      "method": "POST",
      "path": "/auth/logout",
      "summary": "로그아웃",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/Empty"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/Empty"
      },
      "uiErrorAction": "계정 캐시와 SSE를 정리한다. 만료 시 이미 로그아웃된 화면으로 이동한다."
    },
    "getMe": {
      "method": "GET",
      "path": "/me",
      "summary": "현재 계정 조회",
      "pathParams": [],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/User"
      },
      "uiErrorAction": "인증 상태와 허용 역할을 갱신한다."
    },
    "disconnectIntegration": {
      "method": "POST",
      "path": "/integrations/{integration_id}/disconnect",
      "summary": "외부 연동 해제",
      "pathParams": [
        "integration_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/DisconnectInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Deletion"
      },
      "uiErrorAction": "해제 상태와 선택한 삭제 영향 범위를 확인한다."
    },
    "disconnectSource": {
      "method": "POST",
      "path": "/sources/{source_id}/disconnect",
      "summary": "입력·저장 위치 해제",
      "pathParams": [
        "source_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/DisconnectInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Deletion"
      },
      "uiErrorAction": "현재 연결과 삭제 선택을 확인한다."
    },
    "getDashboard": {
      "method": "GET",
      "path": "/dashboard",
      "summary": "통합 메인 조회",
      "pathParams": [],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/Dashboard"
      },
      "uiErrorAction": "현재 계정의 네 영역을 갱신한다."
    },
    "uploadContent": {
      "method": "PUT",
      "path": "/uploads/{upload_id}/content",
      "summary": "예약 파일 바이트 전송",
      "pathParams": [
        "upload_id"
      ],
      "queryParams": [],
      "body": {
        "type": "string",
        "format": "binary"
      },
      "contentType": "application/octet-stream",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Upload"
      },
      "uiErrorAction": "실제 크기·해시·예약을 확인한다. 업로드 상태를 재조회한 후 실패 구간만 복구한다."
    },
    "downloadFile": {
      "method": "GET",
      "path": "/files/{file_ref_id}",
      "summary": "허용된 파일 다운로드",
      "pathParams": [
        "file_ref_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/octet-stream",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "type": "string",
        "format": "binary"
      },
      "uiErrorAction": "파일 참조·권한·보존 상태를 확인하고 만료 파일 접근을 차단한다."
    },
    "putAudioChunk": {
      "method": "PUT",
      "path": "/recordings/{recording_id}/chunks/{seq}",
      "summary": "녹음 조각 전송",
      "pathParams": [
        "recording_id",
        "seq"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/ChunkInput"
      },
      "contentType": "multipart/form-data",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Recording"
      },
      "uiErrorAction": "누락 순번과 해시를 대조하고 저장된 조각은 중복 저장하지 않는다."
    },
    "getRequest": {
      "method": "GET",
      "path": "/requests/{request_id}",
      "summary": "요청 상세·완료 조건 조회",
      "pathParams": [
        "request_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/Request"
      },
      "uiErrorAction": "해당 요청의 실제 완료 조건과 이동 경로를 표시한다."
    },
    "previewDeletion": {
      "method": "POST",
      "path": "/deletions/preview",
      "summary": "삭제 영향 범위 조회",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/DeletePreviewInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/DeleteImpact"
      },
      "uiErrorAction": "현재 대상 및 실제 영향 범위를 확인한다."
    },
    "getDeletion": {
      "method": "GET",
      "path": "/deletions/{deletion_id}",
      "summary": "삭제 작업 상태 조회",
      "pathParams": [
        "deletion_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/Deletion"
      },
      "uiErrorAction": "삭제 상태를 조회한다. 탈퇴된 세션은 복원하지 않는다."
    },
    "listOpsTeams": {
      "method": "GET",
      "path": "/ops/teams",
      "summary": "팀 목록 조회",
      "pathParams": [],
      "queryParams": [
        {
          "name": "cursor",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string",
            "description": "인증 요청 위조 방지 검증 값. 외부 OAuth 인증 코드. 인증 후 이동할 허용된 서비스 내부 주소. 사유"
          },
          "description": "다음 목록 조회 시작 위치"
        },
        {
          "name": "limit",
          "in": "query",
          "required": false,
          "schema": {
            "type": "integer",
            "minimum": 1,
            "maximum": 100,
            "default": 20
          },
          "description": "한 번에 조회할 항목 수"
        }
      ],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/OpsTeamList"
      },
      "uiErrorAction": "권한·최신 상태·입력 또는 운영 감사 상태를 확인하고, 실패한 변경을 자동 반복하지 않는다."
    },
    "createOpsTeam": {
      "method": "POST",
      "path": "/ops/teams",
      "summary": "팀 등록",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/OpsTeamCreate"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/OpsTeam"
      },
      "uiErrorAction": "권한·최신 상태·입력 또는 운영 감사 상태를 확인하고, 실패한 변경을 자동 반복하지 않는다."
    },
    "retireOpsTeam": {
      "method": "POST",
      "path": "/ops/teams/{org_id}/retire",
      "summary": "팀 제거",
      "pathParams": [
        "org_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/OpsTeamRetire"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/OpsTeam"
      },
      "uiErrorAction": "권한·최신 상태·입력 또는 운영 감사 상태를 확인하고, 실패한 변경을 자동 반복하지 않는다."
    },
    "setOpsMembership": {
      "method": "PUT",
      "path": "/ops/teams/{org_id}/members/{user_id}",
      "summary": "팀 구성원·팀 관리자 변경",
      "pathParams": [
        "org_id",
        "user_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/OpsMembershipSet"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/OpsTeam"
      },
      "uiErrorAction": "권한·최신 상태·입력 또는 운영 감사 상태를 확인하고, 실패한 변경을 자동 반복하지 않는다."
    },
    "listOpsTeamMembers": {
      "method": "GET",
      "path": "/ops/teams/{org_id}/members",
      "summary": "팀 구성원·소속 조회",
      "pathParams": [
        "org_id"
      ],
      "queryParams": [
        {
          "name": "cursor",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string",
            "description": "인증 요청 위조 방지 검증 값. 외부 OAuth 인증 코드. 인증 후 이동할 허용된 서비스 내부 주소. 사유"
          },
          "description": "다음 목록 조회 시작 위치"
        },
        {
          "name": "limit",
          "in": "query",
          "required": false,
          "schema": {
            "type": "integer",
            "minimum": 1,
            "maximum": 100,
            "default": 20
          },
          "description": "한 번에 조회할 항목 수"
        }
      ],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/OpsTeamMembers"
      },
      "uiErrorAction": "팀의 최신 소속과 운영 감사 상태를 다시 확인한다."
    },
    "lookupOpsUser": {
      "method": "POST",
      "path": "/ops/users/lookup",
      "summary": "정확한 이메일로 가입 사용자 조회",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/OpsUserLookup"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/OpsUserLookupResult"
      },
      "uiErrorAction": "가입·소속 결과와 운영 감사 상태를 확인하고 이메일은 다시 필요할 때만 입력한다."
    },
    "getOpsUserAiUsage": {
      "method": "GET",
      "path": "/ops/users/{user_id}/ai-usage",
      "summary": "개인별 AI 사용량 조회",
      "pathParams": [
        "user_id"
      ],
      "queryParams": [
        {
          "name": "period_start",
          "in": "query",
          "required": true,
          "schema": {
            "type": "string",
            "format": "date-time"
          }
        },
        {
          "name": "period_end",
          "in": "query",
          "required": true,
          "schema": {
            "type": "string",
            "format": "date-time"
          }
        }
      ],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/OpsUserAiUsage"
      },
      "uiErrorAction": "사용자와 기간, 서비스 관리자 권한 및 운영 감사 상태를 확인한다."
    },
    "getOpsUsage": {
      "method": "GET",
      "path": "/ops/usage",
      "summary": "서비스·개인 저장량 및 팀 필터 조회",
      "pathParams": [],
      "queryParams": [
        {
          "name": "scope",
          "in": "query",
          "required": true,
          "schema": {
            "type": "string",
            "enum": [
              "service",
              "user",
              "team"
            ]
          }
        },
        {
          "name": "user_id",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string",
            "format": "uuid"
          },
          "description": "scope=user에서만 필수"
        },
        {
          "name": "org_id",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string",
            "format": "uuid"
          },
          "description": "scope=team에서만 필수"
        }
      ],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/OpsUsage"
      },
      "uiErrorAction": "권한·최신 상태·입력 또는 운영 감사 상태를 확인하고, 실패한 변경을 자동 반복하지 않는다."
    },
    "listOpsCompanies": {
      "method": "GET",
      "path": "/ops/companies",
      "summary": "listOpsCompanies",
      "pathParams": [],
      "queryParams": [
        {
          "name": "cursor",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string",
            "description": "인증 요청 위조 방지 검증 값. 외부 OAuth 인증 코드. 인증 후 이동할 허용된 서비스 내부 주소. 사유"
          },
          "description": "다음 목록 조회 시작 위치"
        },
        {
          "name": "limit",
          "in": "query",
          "required": false,
          "schema": {
            "type": "integer",
            "minimum": 1,
            "maximum": 100,
            "default": 20
          },
          "description": "한 번에 조회할 항목 수"
        }
      ],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyList"
      },
      "uiErrorAction": ""
    },
    "createOpsCompany": {
      "method": "POST",
      "path": "/ops/companies",
      "summary": "createOpsCompany",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/CompanyCreate"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Company"
      },
      "uiErrorAction": ""
    },
    "listOpsCompanyMembers": {
      "method": "GET",
      "path": "/ops/companies/{company_id}/members",
      "summary": "listOpsCompanyMembers",
      "pathParams": [
        "company_id"
      ],
      "queryParams": [
        {
          "name": "cursor",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string",
            "description": "인증 요청 위조 방지 검증 값. 외부 OAuth 인증 코드. 인증 후 이동할 허용된 서비스 내부 주소. 사유"
          },
          "description": "다음 목록 조회 시작 위치"
        },
        {
          "name": "limit",
          "in": "query",
          "required": false,
          "schema": {
            "type": "integer",
            "minimum": 1,
            "maximum": 100,
            "default": 20
          },
          "description": "한 번에 조회할 항목 수"
        }
      ],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyMemberList"
      },
      "uiErrorAction": ""
    },
    "recoverCompanyAdmin": {
      "method": "POST",
      "path": "/ops/companies/{company_id}/recover-admin",
      "summary": "recoverCompanyAdmin",
      "pathParams": [
        "company_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/CompanyMemberRecovery"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Company"
      },
      "uiErrorAction": ""
    },
    "previewOpsCompanyRetirement": {
      "method": "POST",
      "path": "/ops/companies/{company_id}/retire-preview",
      "summary": "previewOpsCompanyRetirement",
      "pathParams": [
        "company_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/ExpectedRevision"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyRetirePreview"
      },
      "uiErrorAction": ""
    },
    "retireOpsCompany": {
      "method": "POST",
      "path": "/ops/companies/{company_id}/retire",
      "summary": "retireOpsCompany",
      "pathParams": [
        "company_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/CompanyRetireConfirm"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyPurge"
      },
      "uiErrorAction": ""
    },
    "getCompanyPurge": {
      "method": "GET",
      "path": "/ops/companies/{company_id}/purge/{purge_id}",
      "summary": "getCompanyPurge",
      "pathParams": [
        "company_id",
        "purge_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyPurge"
      },
      "uiErrorAction": ""
    }
  },
  "schemas": {
    "Nickname": {
      "type": "object",
      "properties": {
        "nickname": {
          "type": [
            "string",
            "null"
          ]
        }
      },
      "required": [
        "nickname"
      ],
      "additionalProperties": false
    },
    "ReviewerLookup": {
      "type": "object",
      "properties": {
        "user_id": {
          "type": "string",
          "format": "uuid"
        },
        "nickname": {
          "type": "string"
        }
      },
      "required": [
        "user_id",
        "nickname"
      ],
      "additionalProperties": false
    },
    "SupportReplyInput": {
      "type": "object",
      "properties": {
        "body": {
          "type": "string"
        }
      },
      "required": [
        "body"
      ],
      "additionalProperties": false
    },
    "SupportReply": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid"
        },
        "body": {
          "type": "string"
        },
        "delivery_status": {
          "type": "string",
          "enum": [
            "pending",
            "sending",
            "accepted",
            "failed",
            "unknown"
          ]
        }
      },
      "required": [
        "id",
        "body",
        "delivery_status"
      ],
      "additionalProperties": false
    },
    "SupportTicket": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid"
        },
        "type": {
          "type": "string"
        },
        "body": {
          "type": "string"
        },
        "status": {
          "type": "string",
          "enum": [
            "open",
            "answered"
          ]
        },
        "replies": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/SupportReply"
          }
        }
      },
      "required": [
        "id",
        "type",
        "body",
        "status",
        "replies"
      ],
      "additionalProperties": false
    },
    "OpsSupportTicket": {
      "type": "object",
      "properties": {
        "requester_id": {
          "type": "string",
          "format": "uuid",
          "description": "문의 작성자의 계정 UUID"
        },
        "id": {
          "type": "string",
          "format": "uuid"
        },
        "type": {
          "type": "string"
        },
        "body": {
          "type": "string"
        },
        "status": {
          "type": "string",
          "enum": [
            "open",
            "answered"
          ]
        },
        "replies": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/SupportReply"
          }
        }
      },
      "required": [
        "id",
        "type",
        "body",
        "status",
        "replies"
      ],
      "additionalProperties": false
    },
    "SupportList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/SupportTicket"
          }
        },
        "next_cursor": {
          "type": [
            "string",
            "null"
          ]
        }
      },
      "required": [
        "items",
        "next_cursor"
      ],
      "additionalProperties": false
    },
    "Empty": {
      "type": "object",
      "properties": {},
      "additionalProperties": false,
      "description": "빈 요청·응답 객체"
    },
    "Error": {
      "type": "object",
      "properties": {
        "code": {
          "type": "string",
          "description": "공통 오류 식별 코드. 전체 코드·원인·발생 위치·해결 담당은 API 계약 2절의 오류 표를 참조한다."
        },
        "message": {
          "type": "string",
          "description": "안전하게 표시할 메시지"
        },
        "request_id": {
          "type": "string",
          "format": "uuid",
          "description": "HTTP 요청 또는 비동기 오류의 문의·추적 식별자. 서로 다른 요청 ID를 추정하지 않는다."
        },
        "retryable": {
          "type": "boolean",
          "description": "실패 단계의 안전한 재시도 가능 여부(자동 반복 지시 아님)"
        },
        "details": {
          "type": "object",
          "additionalProperties": true,
          "description": "허용된 자원 ID·최신 상태·입력 필드 오류 등 안전한 세부 정보. 원문 예외·비밀 제외."
        },
        "origin": {
          "type": "string",
          "enum": [
            "client",
            "backend",
            "external_service",
            "network",
            "undetermined"
          ],
          "description": "실패가 발생한 위치 또는 조건의 출처. 실제 근거로 선택하며 불명확하면 undetermined. 값: client=브라우저/클라이언트; backend=서버; external_service=외부 제공자; network=연결; undetermined=판단 불가"
        },
        "resolution_owner": {
          "type": "string",
          "enum": [
            "user",
            "frontend",
            "backend",
            "external_service",
            "operator",
            "undetermined"
          ],
          "description": "오류 해결을 담당하는 주체. 값: user=사용자; frontend=프런트엔드; backend=서버; external_service=외부 제공자; operator=운영 담당자; undetermined=판단 불가"
        },
        "stage": {
          "type": "string",
          "enum": [
            "authentication",
            "settings",
            "scheduling",
            "input_collection",
            "upload",
            "extraction",
            "recording",
            "transcription",
            "generation",
            "check",
            "editing",
            "review",
            "delivery",
            "storage",
            "evidence",
            "reminder",
            "backup",
            "deletion",
            "other"
          ],
          "description": "오류 발생 처리 단계. 값: authentication=인증; settings=설정; scheduling=예약; input_collection=자료확보; upload=업로드; extraction=추출; recording=녹음; transcription=전사; generation=생성; check=검수; editing=편집; review=검토; delivery=발송; storage=저장; evidence=증빙; reminder=알림; backup=백업; deletion=삭제; other=기타"
        },
        "external_result": {
          "type": "string",
          "enum": [
            "not_applicable",
            "not_started",
            "accepted",
            "confirmed_failure",
            "unknown"
          ],
          "description": "외부 효과의 확인 수준. 값: not_applicable=해당 없음; not_started=호출 전; accepted=접수 확인; confirmed_failure=미접수 확정; unknown=불명확"
        },
        "resolution_role": {
          "anyOf": [
            {
              "type": "string",
              "enum": [
                "account_owner",
                "author",
                "report_reviewer",
                "evidence_assignee",
                "evidence_reviewer",
                "recipient",
                "administrator"
              ],
              "description": "사용자가 해결해야 할 때의 업무별 역할. 해당하지 않으면 null 또는 생략."
            },
            {
              "type": "null"
            }
          ],
          "description": "사용자가 해결해야 할 때의 업무별 역할. 해당하지 않으면 null 또는 생략."
        }
      },
      "additionalProperties": false,
      "required": [
        "code",
        "message",
        "request_id",
        "retryable",
        "origin",
        "resolution_owner",
        "stage",
        "external_result"
      ],
      "description": "공통 오류 정보. details는 허용된 자원 ID·최신 상태·입력 필드 오류만. 원문 예외나 비밀 금지."
    },
    "User": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "사용자 계정의 고유 ID."
        },
        "display_name": {
          "type": "string",
          "description": "표시 이름"
        },
        "email": {
          "type": "string",
          "description": "이메일"
        },
        "timezone": {
          "type": "string",
          "description": "시간대"
        },
        "status": {
          "type": "string",
          "enum": [
            "active",
            "withdrawing",
            "deleted"
          ],
          "description": "사용자 계정의 처리 상태. 값: active=활성; withdrawing=회원 탈퇴 처리 중; deleted=삭제됨"
        },
        "is_org_admin": {
          "type": "boolean",
          "description": "팀 관리자 권한 보유 여부"
        },
        "state_version": {
          "type": "integer",
          "format": "int64",
          "description": "사용자에게 보이는 확정 상태 변경 번호"
        },
        "admin_org_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uuid"
          },
          "description": "관리 권한을 가진 팀 식별자 목록"
        },
        "is_service_admin": {
          "type": "boolean",
          "description": "서버가 부여한 독립 서비스 운영 권한의 현재 유효 여부; 팀 관리자와 별개"
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "display_name",
        "email",
        "timezone",
        "status",
        "is_org_admin",
        "state_version",
        "admin_org_ids",
        "is_service_admin"
      ],
      "description": "사용자 계정"
    },
    "Redirect": {
      "type": "object",
      "properties": {
        "authorization_url": {
          "type": "string",
          "description": "외부 서비스 동의 화면 주소"
        }
      },
      "additionalProperties": false,
      "required": [
        "authorization_url"
      ],
      "description": "인증 화면 이동 응답"
    },
    "RecipientInput": {
      "type": "object",
      "properties": {
        "email": {
          "type": "string",
          "format": "email",
          "maxLength": 254,
          "description": "이메일",
          "pattern": "^(?=[^@]{1,64}@)[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?=[^@]{1,253}(?![\\s\\S]))[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*(?![\\s\\S])"
        },
        "address_kind": {
          "type": "string",
          "enum": [
            "to",
            "cc"
          ],
          "description": "메일 수신 구분(To/CC). 값: to=직접 수신; cc=참조 수신"
        },
        "visible_section_ids": {
          "type": "array",
          "items": {
            "type": "string"
          },
          "description": "legacy: section IDs; flow_v2: disclosure group IDs from the fixed definition. Server projects before binding. No client-expanded facts."
        },
        "attachment_ref_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uuid"
          },
          "description": "전달 대상 첨부 파일 참조 식별자 목록"
        },
        "recipient_role": {
          "type": "string",
          "enum": [
            "recipient",
            "reference"
          ],
          "description": "업무상 수신 또는 참조 역할. To/CC와 별개"
        },
        "required_recipient": {
          "type": "boolean",
          "description": "핵심 수신 대상 부재 시 활성화 근거가 되는 명시적 일반 필수 수신 대상. 서버 검증."
        },
        "visible_followup_keys": {
          "type": "array",
          "items": {
            "type": "string",
            "description": "공개할 후속 업무 ID"
          },
          "uniqueItems": true,
          "description": "공개할 후속 업무 ID",
          "default": []
        },
        "visible_assignee_keys": {
          "type": "array",
          "items": {
            "type": "string",
            "description": "담당자 공개 허용 후속 업무 ID"
          },
          "uniqueItems": true,
          "description": "담당자 공개 허용 후속 업무 ID",
          "default": []
        },
        "visible_deadline_keys": {
          "type": "array",
          "items": {
            "type": "string",
            "description": "기한 공개 허용 후속 업무 ID"
          },
          "uniqueItems": true,
          "description": "기한 공개 허용 후속 업무 ID",
          "default": []
        },
        "visible_source_ref_keys": {
          "type": "array",
          "items": {
            "type": "string",
            "description": "공개할 근거 참조 키"
          },
          "uniqueItems": true,
          "description": "공개할 근거 참조 키",
          "default": []
        },
        "visible_recipient_emails": {
          "type": "array",
          "items": {
            "type": "string",
            "description": "공개할 수신자 목록"
          },
          "uniqueItems": true,
          "description": "공개할 수신자 목록",
          "default": []
        }
      },
      "additionalProperties": false,
      "required": [
        "email",
        "address_kind",
        "visible_section_ids",
        "attachment_ref_ids",
        "recipient_role"
      ],
      "description": "작성자가 수동 공개 범위 지정(기본 미공개). 모든 정보는 서버에서 투영·검증. 동일 범위와 수신자 가시성만 공유. audience_key는 서버 계산. 결재자 및 후속 담당자 역할은 서버가 승인된 배정에서 산출."
    },
    "ReportDefaults": {
      "type": "object",
      "properties": {
        "title_query": {
          "type": "string",
          "maxLength": 200,
          "description": "자동 수집 제목 검색 조건 (대소문자 구분 없는 부분 일치, 빈 값은 전체)"
        },
        "template_id": {
          "type": "string",
          "format": "uuid",
          "description": "작성자가 선택할 수 있는 활성 양식의 버전 ID. 개인 기본값·일정 저장과 예약 회차 시작 시 권한을 확인한다."
        },
        "reviewer_id": {
          "type": "string",
          "format": "uuid",
          "description": "업무별 독립 보고서 검토자 식별자"
        },
        "recipients": {
          "type": "array",
          "maxItems": 50,
          "items": {
            "$ref": "#/components/schemas/RecipientInput"
          },
          "description": "수신 대상 목록"
        },
        "input_source_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uuid"
          },
          "description": "자동 수집에 사용하는 입력 위치 식별자 목록"
        },
        "output_source_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uuid"
          },
          "description": "외부 저장에 사용하는 위치 식별자 목록"
        },
        "input_modes": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "recording",
              "automatic",
              "direct"
            ]
          },
          "uniqueItems": true,
          "minItems": 1,
          "maxItems": 3,
          "description": "녹음·자동 수집·직접 입력 선택 목록. 값: recording=녹음; automatic=자동 수집; direct=직접 입력"
        },
        "work_context": {
          "$ref": "#/components/schemas/WorkContext"
        },
        "completion_policy": {
          "$ref": "#/components/schemas/CompletionPolicy"
        },
        "scope_values": {
          "$ref": "#/components/schemas/ScopeValues"
        }
      },
      "additionalProperties": false,
      "required": [
        "recipients",
        "input_source_ids",
        "output_source_ids",
        "input_modes"
      ],
      "description": "보고서 작성 기본 설정"
    },
    "Absence": {
      "type": "object",
      "properties": {
        "absence_type": {
          "type": "string",
          "enum": [
            "vacation",
            "annual_leave",
            "monthly_leave",
            "half_day",
            "unspecified"
          ],
          "description": "부재 유형 (unspecified는 기존 자료 호환용)"
        },
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "부재 기간의 고유 ID."
        },
        "start_at": {
          "type": "string",
          "format": "date-time",
          "description": "시작 시각"
        },
        "end_at": {
          "type": "string",
          "format": "date-time",
          "description": "종료 시각"
        },
        "timezone": {
          "type": "string",
          "description": "시간대"
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "start_at",
        "end_at",
        "timezone"
      ],
      "description": "부재 기간"
    },
    "Template": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "보고서 양식의 고유 ID."
        },
        "template_key": {
          "type": "string",
          "description": "같은 소유 범위 안에서 버전을 묶는 키. 선택과 조회에는 버전 ID를 사용한다."
        },
        "version": {
          "type": "integer",
          "format": "int32",
          "description": "버전"
        },
        "title": {
          "type": "string",
          "description": "실제 제목"
        },
        "schema": {
          "type": "object",
          "additionalProperties": true,
          "description": "양식 항목·형식 정의"
        },
        "definition_format": {
          "type": "string",
          "enum": [
            "docx_v1",
            "flow_v2"
          ]
        },
        "catalog_visibility": {
          "type": "string",
          "enum": [
            "official",
            "template_only",
            "excluded"
          ]
        },
        "owner": {
          "$ref": "#/components/schemas/TemplateOwner"
        },
        "definition_digest": {
          "anyOf": [
            {
              "type": "string",
              "pattern": "^[0-9a-f]{64}$"
            },
            {
              "type": "null"
            }
          ]
        },
        "editor_definition": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/EditorDefinition"
            },
            {
              "type": "null"
            }
          ]
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "template_key",
        "version",
        "title",
        "schema"
      ],
      "description": "보고서 양식. schema는 공개 항목·형식 및 검증 규칙을 반환한다. 비공개 DOCX 매핑과 S3 객체 정보는 노출하지 않는다. 필수 입력 파일 정의 없음."
    },
    "Run": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "개별 작성 실행의 고유 ID."
        },
        "workflow_id": {
          "type": "string",
          "format": "uuid",
          "description": "업무 식별자"
        },
        "kind": {
          "type": "string",
          "enum": [
            "initial",
            "revision",
            "restore"
          ],
          "description": "작성 실행 시작 사유. 값: initial=최초 작성 실행; revision=정식 버전 수정 실행; restore=내부 복원 실행"
        },
        "status": {
          "type": "string",
          "enum": [
            "waiting_slot",
            "collecting",
            "generating",
            "checking",
            "editing",
            "review_pending",
            "approved",
            "blocked",
            "ended",
            "finalized"
          ],
          "description": "업무 작성 실행의 상태. 값: waiting_slot=활성 업무 슬롯 확보 대기; collecting=입력 확보 중; generating=AI 초안 생성 중; checking=최초 AI 검수 중; editing=편집 중; review_pending=독립 보고서 검토 대기; approved=승인 확정; blocked=해결 대기 또는 실행 차단; ended=명시 종료"
        },
        "input_modes": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "recording",
              "automatic",
              "direct"
            ]
          },
          "minItems": 1,
          "maxItems": 3,
          "uniqueItems": true,
          "description": "해당 실행에 적용된 입력 방식. 사용자 현재 기본값과 구분."
        },
        "period_start": {
          "type": "string",
          "format": "date-time",
          "description": "보고 기간 시작"
        },
        "period_end": {
          "type": "string",
          "format": "date-time",
          "description": "보고 기간 종료"
        },
        "deadline_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time"
            },
            {
              "type": "null"
            }
          ],
          "description": "마감 시각"
        },
        "blocked_stage": {
          "type": "string",
          "description": "해결이 필요한 처리 단계"
        },
        "error_code": {
          "type": "string",
          "description": "실패 원인 식별 코드"
        },
        "slot_held": {
          "type": "boolean",
          "description": "해당 작성 실행의 활성 업무 슬롯 보유 여부"
        },
        "state_version": {
          "type": "integer",
          "format": "int64",
          "description": "사용자에게 보이는 확정 상태 변경 번호"
        },
        "assignment_epoch": {
          "type": "integer",
          "format": "int64",
          "minimum": 1,
          "description": "회사 업무에서 현재 담당자 배정을 식별하는 세대 번호. 회사 Run 조회 응답에 포함한다."
        },
        "input_selection_closed_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time",
              "description": "입력 선택을 종료한 시각. 미종료면 null."
            },
            {
              "type": "null"
            }
          ],
          "description": "입력 선택을 종료한 시각. 미종료면 null."
        },
        "selection_finalized_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time",
              "description": "자동 탐색 종료 및 실제 수집 대상 목록 확정 시각."
            },
            {
              "type": "null"
            }
          ],
          "description": "자동 탐색 종료 및 실제 수집 대상 목록 확정 시각."
        },
        "input_ready": {
          "type": "boolean",
          "description": "선택 종료·탐색 확정·전체 비제외 입력 유효·유효 입력 1개 이상 및 선택 방식별 0건 해결 여부를 DB에서 계산"
        },
        "error": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/Error"
            },
            {
              "type": "null"
            }
          ],
          "description": "해결 대기 원인"
        },
        "actor_scope": {
          "$ref": "#/components/schemas/ActorScope"
        },
        "completion_policy": {
          "$ref": "#/components/schemas/CompletionPolicy"
        },
        "scope_values": {
          "$ref": "#/components/schemas/ScopeValues"
        },
        "calculation_input_roles": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/InputRole"
          },
          "maxItems": 16,
          "description": "현재 실행 담당자가 파일을 선택할 때 사용하는 고정 양식 버전의 자료 역할. 검토자·수신자 응답에서는 생략한다."
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "workflow_id",
        "kind",
        "status",
        "input_modes",
        "period_start",
        "period_end",
        "deadline_at",
        "slot_held",
        "state_version",
        "input_selection_closed_at",
        "selection_finalized_at",
        "input_ready"
      ],
      "description": "업무 작성 실행 상태"
    },
    "Request": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "완료 조건이 있는 사용자 요청의 고유 ID."
        },
        "kind": {
          "type": "string",
          "enum": [
            "review",
            "revision",
            "receipt",
            "evidence",
            "input_recovery",
            "backup",
            "deletion_warning"
          ],
          "description": "사용자 요청의 완료 조건 유형. 값: review=보고서 검토 요청; revision=반려 수정 요청; receipt=명시 수신 확인 요청; evidence=증빙 요청; input_recovery=실제 입력·복구 해결 요청; backup=백업 관련 해결 요청; deletion_warning=삭제 경고 요청"
        },
        "subject_id": {
          "type": "string",
          "format": "uuid",
          "description": "요청 종류에 대응하는 실제 대상 식별자"
        },
        "status": {
          "type": "string",
          "enum": [
            "open",
            "completed",
            "closed"
          ],
          "description": "완료 조건이 있는 사용자 요청의 처리 상태. 값: open=미완료 요청 유지; completed=완료 조건 충족; closed=완료 조건과 별개로 종료"
        },
        "deadline_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time"
            },
            {
              "type": "null"
            }
          ],
          "description": "마감 시각"
        },
        "next_notify_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 알림 예정 시각"
        },
        "allowed_action": {
          "type": "string",
          "description": "해당 요청의 완료 조건을 해결하는 허용 조작"
        },
        "workflow_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "요청과 연결된 업무 ID. 업무에 연결되지 않는 요청은 null일 수 있다."
            },
            {
              "type": "null"
            }
          ],
          "description": "요청과 연결된 업무 ID. 업무에 연결되지 않는 요청은 null일 수 있다."
        },
        "warning_kind": {
          "anyOf": [
            {
              "type": "string",
              "enum": [
                "pdf",
                "recovery"
              ],
              "description": "삭제 경고의 종류. 다른 요청은 null."
            },
            {
              "type": "null"
            }
          ],
          "description": "삭제 경고의 종류. 다른 요청은 null. 값: pdf=PDF 미확보; recovery=복구용 백업 미확보"
        },
        "acknowledged_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time",
              "description": "해당 요청의 사용자 명시 확인 시각. 요청 완료 시각과 다르다."
            },
            {
              "type": "null"
            }
          ],
          "description": "해당 요청의 사용자 명시 확인 시각. 요청 완료 시각과 다르다."
        },
        "completed_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time",
              "description": "도메인 완료 조건을 충족하여 요청이 완료된 시각."
            },
            {
              "type": "null"
            }
          ],
          "description": "도메인 완료 조건을 충족하여 요청이 완료된 시각."
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "kind",
        "subject_id",
        "status",
        "deadline_at",
        "next_notify_at",
        "allowed_action",
        "workflow_id",
        "warning_kind",
        "acknowledged_at",
        "completed_at"
      ],
      "description": "완료 조건이 있는 사용자 요청"
    },
    "ReviewSummary": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "검토 요청 목록 항목의 고유 ID."
        },
        "workflow_id": {
          "type": "string",
          "format": "uuid",
          "description": "업무 식별자"
        },
        "report_id": {
          "type": "string",
          "format": "uuid",
          "description": "보고서 식별자"
        },
        "revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "정식 보고서 버전 식별자"
        },
        "title": {
          "type": "string",
          "description": "실제 제목"
        },
        "reviewer_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "업무별 독립 보고서 검토자 식별자"
            },
            {
              "type": "null"
            }
          ],
          "description": "업무별 독립 보고서 검토자 식별자 연결이 삭제된 유효 이력에서만 null. 실행에 필요한 참조가 없으면 신규 동작 금지."
        },
        "editing": {
          "type": "boolean",
          "description": "현재 편집 중 신호 여부"
        },
        "requested_at": {
          "type": "string",
          "format": "date-time",
          "description": "요청 시각"
        },
        "status": {
          "type": "string",
          "enum": [
            "pending",
            "approved",
            "rejected",
            "superseded",
            "cancelled"
          ],
          "description": "검토 요청 목록 항목의 처리 상태. 값: pending=독립 보고서 검토 대기; approved=승인 확정; rejected=반려; superseded=새 요청으로 대체됨; cancelled=취소됨"
        },
        "config_digest": {
          "type": "string",
          "pattern": "^[0-9a-f]{64}$",
          "description": "서버 계산 승인 대상 구성 SHA-256"
        },
        "output_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uuid",
            "description": "고정 검토 출력 ID"
          },
          "minItems": 1,
          "uniqueItems": true,
          "description": "검토 요청과 고정한 출력 목록"
        },
        "decision_reason": {
          "anyOf": [
            {
              "type": "string",
              "description": "독립 검토자의 결정 사유. 반려 대상 항목 ID는 rejected_section_ids에서 별도 제공."
            },
            {
              "type": "null"
            }
          ],
          "description": "독립 검토자의 결정 사유. 반려 대상 항목 ID는 rejected_section_ids에서 별도 제공."
        },
        "rejected_section_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "description": "반려 항목 ID"
          },
          "uniqueItems": true,
          "description": "반려 항목(반려 아닌 경우 빈 목록)"
        },
        "decided_by": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "승인·반려를 결정한 독립 검토자 ID."
            },
            {
              "type": "null"
            }
          ],
          "description": "승인·반려를 결정한 독립 검토자 ID."
        },
        "decided_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time",
              "description": "승인·반려 결정 확정 시각."
            },
            {
              "type": "null"
            }
          ],
          "description": "승인·반려 결정 확정 시각."
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "workflow_id",
        "report_id",
        "revision_id",
        "title",
        "reviewer_id",
        "editing",
        "requested_at",
        "status",
        "config_digest",
        "output_ids",
        "decision_reason",
        "rejected_section_ids",
        "decided_by",
        "decided_at"
      ],
      "description": "검토 요청 목록 항목"
    },
    "Dashboard": {
      "type": "object",
      "properties": {
        "active_run": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/Run"
            },
            {
              "type": "null"
            }
          ],
          "description": "현재 활성 작성 실행 정보"
        },
        "checklist": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Request"
          },
          "description": "체크리스트"
        },
        "review_pending": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/ReviewSummary"
          },
          "description": "본인에게 배정된 검토 대기 업무 목록"
        },
        "defaults": {
          "$ref": "#/components/schemas/ReportDefaults",
          "description": "기본값"
        },
        "templates": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Template"
          },
          "description": "요청자가 선택할 수 있는 활성 양식 버전 목록"
        },
        "company_contexts": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/MyCompany"
          },
          "maxItems": 500
        }
      },
      "additionalProperties": false,
      "required": [
        "active_run",
        "checklist",
        "review_pending",
        "defaults",
        "templates"
      ],
      "description": "통합 메인 화면 데이터. 로그인 가입자 모두 동일 네 영역. review_pending은 본인 배정 pending만; 없으면 []."
    },
    "Upload": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "용량 예약·업로드 작업의 고유 ID."
        },
        "status": {
          "type": "string",
          "enum": [
            "reserved",
            "staged",
            "committed",
            "released",
            "expired"
          ],
          "description": "소유자별 논리 용량 예약과 실제 업로드의 상태. 값: reserved=용량 예약 완료; staged=바이트 검증 완료·아직 자료 참조에 연결되지 않음; committed=정식 확정; released=용량 예약 해제; expired=기한 만료"
        },
        "reserved_bytes": {
          "type": "integer",
          "format": "int64",
          "description": "업로드를 위해 예약한 용량(바이트)"
        },
        "actual_bytes": {
          "anyOf": [
            {
              "type": "integer",
              "format": "int64"
            },
            {
              "type": "null"
            }
          ],
          "description": "실측 파일 바이트 수"
        },
        "sha256": {
          "anyOf": [
            {
              "type": "string",
              "pattern": "^[0-9a-f]{64}$"
            },
            {
              "type": "null"
            }
          ],
          "description": "파일 바이트의 SHA-256 해시"
        },
        "expires_at": {
          "type": "string",
          "format": "date-time",
          "description": "업로드 용량 예약의 만료 시각."
        },
        "purpose": {
          "type": "string",
          "enum": [
            "input",
            "backup",
            "pc_result",
            "template_registration",
            "company_library"
          ],
          "description": "입력 파일/복구용 백업/PC 읽기 결과. 증빙 업로드 금지"
        },
        "run_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "파일을 입력으로 사용할 작성 실행 ID."
            },
            {
              "type": "null"
            }
          ],
          "description": "파일을 입력으로 사용할 작성 실행 ID."
        },
        "input_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "파일을 연결할 실제 선택 입력 항목 ID."
            },
            {
              "type": "null"
            }
          ],
          "description": "파일을 연결할 실제 선택 입력 항목 ID."
        },
        "target_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "백업 재등록 또는 PC 명령 결과 등 업로드 목적에 해당하는 실제 대상 ID."
            },
            {
              "type": "null"
            }
          ],
          "description": "백업 재등록 또는 PC 명령 결과 등 업로드 목적에 해당하는 실제 대상 ID."
        },
        "filename": {
          "type": "string",
          "description": "파일명"
        },
        "media_type": {
          "type": "string",
          "description": "파일 매체 유형"
        },
        "declared_bytes": {
          "type": "integer",
          "minimum": 0,
          "format": "int64",
          "description": "신고 바이트 수"
        },
        "owner": {
          "$ref": "#/components/schemas/OwnerRef"
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "status",
        "reserved_bytes",
        "actual_bytes",
        "sha256",
        "expires_at",
        "purpose",
        "run_id",
        "input_id",
        "target_id",
        "filename",
        "media_type",
        "declared_bytes"
      ],
      "description": "소유자별 논리 용량 예약과 실제 업로드 상태. 임시 객체 키는 서버 내부 정보. 예약/확정/해제와 실제 참조를 트랜잭션 처리."
    },
    "VersionDiff": {
      "type": "object",
      "properties": {
        "left_id": {
          "type": "string",
          "format": "uuid",
          "description": "비교 기준 버전 식별자"
        },
        "right_id": {
          "type": "string",
          "format": "uuid",
          "description": "비교 대상 버전 식별자"
        },
        "mode": {
          "type": "string",
          "enum": [
            "section",
            "sentence",
            "paragraph",
            "line",
            "metadata"
          ],
          "description": "방식. 값: section=보고서 항목 단위 비교; sentence=문장 단위 비교; paragraph=문단 단위 비교; line=줄 단위 비교; metadata=파일 정보 비교"
        },
        "changes": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/DiffItem"
          },
          "description": "변경 내용"
        },
        "limitation": {
          "type": "string",
          "description": "제한 사항"
        }
      },
      "additionalProperties": false,
      "required": [
        "left_id",
        "right_id",
        "mode",
        "changes"
      ],
      "description": "버전 비교 결과"
    },
    "DiffItem": {
      "type": "object",
      "properties": {
        "kind": {
          "type": "string",
          "enum": [
            "added",
            "removed",
            "modified",
            "moved"
          ],
          "description": "개별 변경 항목에서 구분하는 종류. 값: added=추가됨; removed=삭제됨; modified=수정됨; moved=순서 이동"
        },
        "item_id": {
          "type": "string",
          "description": "항목 식별자"
        },
        "before": {
          "type": "string",
          "description": "변경 전"
        },
        "after": {
          "type": "string",
          "description": "변경 후"
        }
      },
      "additionalProperties": false,
      "required": [
        "kind",
        "item_id"
      ],
      "description": "개별 변경 항목"
    },
    "Recording": {
      "type": "object",
      "properties": {
        "classification": {
          "$ref": "#/components/schemas/ClassificationSummary"
        },
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "녹음의 고유 ID."
        },
        "status": {
          "type": "string",
          "enum": [
            "recording",
            "uploading",
            "ready",
            "interrupted",
            "failed",
            "cancelled"
          ],
          "description": "녹음의 상태. 값: recording=녹음; uploading=파일 전송 중; ready=전사 가능한 음성 확보; interrupted=녹음 중단; failed=실패 확정; cancelled=취소됨"
        },
        "received_sequences": {
          "type": "array",
          "items": {
            "type": "integer",
            "format": "int32"
          },
          "description": "서버가 수신을 확인한 녹음 조각 순번 목록"
        },
        "missing_ranges": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Range"
          },
          "description": "누락된 녹음 시간 또는 조각 범위"
        },
        "codec": {
          "type": "string",
          "description": "음성 인코딩 방식"
        },
        "container": {
          "type": "string",
          "description": "파일 컨테이너 형식"
        },
        "duration_ms": {
          "type": "integer",
          "format": "int64",
          "description": "지속 시간(밀리초)"
        }
      },
      "additionalProperties": false,
      "required": [
        "classification",
        "id",
        "status",
        "received_sequences",
        "missing_ranges",
        "codec",
        "container",
        "duration_ms"
      ],
      "description": "녹음 상태"
    },
    "Range": {
      "type": "object",
      "properties": {
        "start": {
          "type": "integer",
          "format": "int32",
          "description": "시작"
        },
        "end": {
          "type": "integer",
          "format": "int32",
          "description": "종료"
        }
      },
      "additionalProperties": false,
      "required": [
        "start",
        "end"
      ],
      "description": "시간 또는 조각 범위"
    },
    "ChunkInput": {
      "type": "object",
      "properties": {
        "chunk_key": {
          "type": "string",
          "description": "동일 녹음 조각 중복 방지 키"
        },
        "seq": {
          "type": "integer",
          "format": "int32",
          "minimum": 0,
          "description": "녹음 조각 순번"
        },
        "offset_ms": {
          "type": "integer",
          "format": "int64",
          "minimum": 0,
          "description": "녹음 시작 기준 조각 시작 위치(밀리초)"
        },
        "duration_ms": {
          "type": "integer",
          "format": "int64",
          "minimum": 0,
          "description": "지속 시간(밀리초)"
        },
        "sha256": {
          "type": "string",
          "pattern": "^[0-9a-f]{64}$",
          "description": "파일 바이트의 SHA-256 해시"
        },
        "file": {
          "type": "string",
          "format": "binary",
          "description": "파일"
        }
      },
      "additionalProperties": false,
      "required": [
        "chunk_key",
        "seq",
        "offset_ms",
        "duration_ms",
        "sha256",
        "file"
      ],
      "description": "녹음 조각 전송 입력"
    },
    "DeletePreviewInput": {
      "type": "object",
      "properties": {
        "target_kind": {
          "type": "string",
          "enum": [
            "document",
            "report",
            "file_ref",
            "integration",
            "source",
            "account"
          ],
          "description": "대상 종류. 값: document=원본 문서; report=보고서; file_ref=논리적 파일 참조; integration=외부 연동; source=입력·저장 출처; account=계정 전체"
        },
        "target_id": {
          "type": "string",
          "format": "uuid",
          "description": "작업이 처리할 실제 대상 식별자"
        },
        "scope": {
          "type": "string",
          "enum": [
            "source_only",
            "include_derived",
            "connection_only",
            "account"
          ],
          "description": "이 기록이 적용되는 권한·자료·팀 범위. 값: source_only=원본만 삭제; include_derived=파생 자료까지 포함; connection_only=연결만 해제; account=계정 전체"
        },
        "owner": {
          "$ref": "#/components/schemas/OwnerRef"
        }
      },
      "additionalProperties": false,
      "required": [
        "target_kind",
        "target_id",
        "scope"
      ],
      "description": "삭제 영향 확인 요청"
    },
    "DeleteImpact": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "삭제 영향 범위의 고유 ID."
        },
        "scope": {
          "type": "string",
          "description": "이 기록이 적용되는 권한·자료·팀 범위"
        },
        "affected_resources": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/DeleteResource"
          },
          "description": "영향받은 자원 목록"
        },
        "impact_digest": {
          "type": "string",
          "pattern": "^[0-9a-f]{64}$",
          "description": "삭제 영향 범위 확인용 해시"
        },
        "requires_confirmation": {
          "type": "boolean",
          "description": "사용자 최종 확인이 필요한지 여부"
        },
        "last_admin_teams": {
          "type": "array",
          "description": "탈퇴자가 마지막 활성 팀 관리자인 팀; 없으면 빈 배열",
          "items": {
            "$ref": "#/components/schemas/LastAdminTeam"
          }
        },
        "company_impacts": {
          "$ref": "#/components/schemas/CompanyAccountImpactList"
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "scope",
        "affected_resources",
        "impact_digest",
        "requires_confirmation",
        "last_admin_teams"
      ],
      "description": "삭제 영향 범위"
    },
    "LastAdminTeam": {
      "type": "object",
      "description": "회원 탈퇴 미리보기의 마지막 팀 관리자 대상",
      "properties": {
        "org_id": {
          "type": "string",
          "format": "uuid",
          "description": "팀 ID"
        },
        "name": {
          "type": "string",
          "description": "팀 이름"
        },
        "revision": {
          "type": "integer",
          "format": "int64",
          "minimum": 1,
          "description": "미리보기 시점 팀 변경 버전"
        }
      },
      "required": [
        "org_id",
        "name",
        "revision"
      ],
      "additionalProperties": false
    },
    "DeleteResource": {
      "type": "object",
      "properties": {
        "kind": {
          "type": "string",
          "description": "삭제 영향 확인의 대상 자원 종류."
        },
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "삭제 영향 대상의 고유 ID."
        },
        "access_effect": {
          "type": "string",
          "description": "접근 외부·업무 효과"
        }
      },
      "additionalProperties": false,
      "required": [
        "kind",
        "id",
        "access_effect"
      ],
      "description": "삭제 영향 대상"
    },
    "Deletion": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "삭제 작업의 고유 ID."
        },
        "status": {
          "type": "string",
          "enum": [
            "pending",
            "running",
            "succeeded",
            "failed"
          ],
          "description": "삭제 작업의 상태. 값: pending=삭제 실행 대기; running=Worker 실행권 보유·처리 중; succeeded=작업 성공 확정; failed=실패 확정"
        },
        "provider_revocation": {
          "type": "string",
          "enum": [
            "pending",
            "revoked",
            "unconfirmed",
            "not_supported"
          ],
          "description": "로컬 삭제와 독립된 제공자 자격증명 폐기 상태. 미확인 또는 미지원은 외부 폐기 성공이 아니다."
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "status"
      ],
      "description": "삭제 작업 상태"
    },
    "DisconnectInput": {
      "type": "object",
      "properties": {
        "delete_collected_data": {
          "type": "boolean",
          "description": "기존 수집 자료도 삭제할지 여부"
        },
        "impact_id": {
          "type": "string",
          "format": "uuid",
          "description": "영향 범위 식별자"
        },
        "impact_digest": {
          "type": "string",
          "pattern": "^[0-9a-f]{64}$",
          "description": "삭제 영향 범위 확인용 해시"
        }
      },
      "additionalProperties": false,
      "required": [
        "delete_collected_data"
      ],
      "description": "연동 해제 및 자료 삭제 선택"
    },
    "OpsTeam": {
      "type": "object",
      "description": "팀 기본 정보",
      "properties": {
        "id": {
          "type": "string",
          "description": "팀 ID",
          "format": "uuid"
        },
        "name": {
          "type": "string",
          "description": "팀 이름",
          "minLength": 1,
          "maxLength": 100
        },
        "status": {
          "type": "string",
          "description": "팀 상태",
          "enum": [
            "active",
            "retired"
          ]
        },
        "purge_due_at": {
          "type": [
            "string",
            "null"
          ],
          "description": "팀 데이터 삭제 기한; active이면 null",
          "format": "date-time"
        },
        "active_member_count": {
          "type": "integer",
          "description": "활성 구성원 수",
          "format": "int64",
          "minimum": 0
        },
        "active_admin_count": {
          "type": "integer",
          "description": "활성 팀 관리자 수",
          "format": "int64",
          "minimum": 0
        },
        "revision": {
          "type": "integer",
          "description": "팀 변경 버전",
          "format": "int64",
          "minimum": 1
        }
      },
      "required": [
        "id",
        "name",
        "status",
        "active_member_count",
        "active_admin_count",
        "revision",
        "purge_due_at"
      ],
      "additionalProperties": false
    },
    "OpsTeamList": {
      "type": "object",
      "description": "페이지별 팀 목록과 전체 팀 수. 활성 팀과 제거 후 삭제 대기 팀을 포함하고 영구 삭제된 팀은 제외한다.",
      "properties": {
        "total_count": {
          "type": "integer",
          "format": "int64",
          "minimum": 0,
          "description": "커서와 페이지 크기에 관계없는 전체 팀 수"
        },
        "items": {
          "type": "array",
          "description": "팀 목록",
          "items": {
            "$ref": "#/components/schemas/OpsTeam"
          },
          "maxItems": 100
        },
        "next_cursor": {
          "type": [
            "string",
            "null"
          ],
          "description": "불투명 다음 커서"
        }
      },
      "required": [
        "total_count",
        "items",
        "next_cursor"
      ],
      "additionalProperties": false
    },
    "OpsTeamMember": {
      "type": "object",
      "description": "팀에 기존 소속 이력이 있는 사용자",
      "properties": {
        "user_id": {
          "type": "string",
          "format": "uuid",
          "description": "가입 사용자 ID"
        },
        "state": {
          "type": "string",
          "enum": [
            "inactive",
            "member",
            "admin"
          ],
          "description": "현재 팀 소속 상태. absent 소속은 목록 행이 없음."
        }
      },
      "required": [
        "user_id",
        "state"
      ],
      "additionalProperties": false
    },
    "OpsTeamMembers": {
      "type": "object",
      "description": "팀 소속 페이지와 조회 기준 revision",
      "properties": {
        "org_id": {
          "type": "string",
          "format": "uuid",
          "description": "팀 ID"
        },
        "revision": {
          "type": "integer",
          "format": "int64",
          "minimum": 1,
          "description": "조회한 팀 변경 버전"
        },
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/OpsTeamMember"
          },
          "maxItems": 100,
          "description": "기존 소속 목록. absent는 포함하지 않음."
        },
        "next_cursor": {
          "type": [
            "string",
            "null"
          ],
          "description": "불투명 다음 커서"
        }
      },
      "required": [
        "org_id",
        "revision",
        "items",
        "next_cursor"
      ],
      "additionalProperties": false
    },
    "OpsUserLookup": {
      "type": "object",
      "description": "가입 사용자 정확한 이메일 조회 요청",
      "properties": {
        "email": {
          "type": "string",
          "format": "email",
          "description": "완전 일치 조회. 요청 본문을 로그에 남기지 않는다.",
          "minLength": 3,
          "maxLength": 254
        },
        "org_id": {
          "type": "string",
          "format": "uuid",
          "description": "선택 팀 소속 상태를 함께 조회할 때 지정"
        }
      },
      "required": [
        "email"
      ],
      "additionalProperties": false
    },
    "OpsUserTeamMembership": {
      "type": "object",
      "description": "정확한 이메일 조회의 팀별 소속 상태",
      "properties": {
        "org_id": {
          "type": "string",
          "format": "uuid"
        },
        "state": {
          "type": "string",
          "enum": [
            "absent",
            "inactive",
            "member",
            "admin"
          ]
        }
      },
      "required": [
        "org_id",
        "state"
      ],
      "additionalProperties": false
    },
    "OpsUserLookupResult": {
      "type": "object",
      "description": "가입 사용자와 선택 팀의 소속 조회 결과",
      "properties": {
        "user_id": {
          "type": [
            "string",
            "null"
          ],
          "format": "uuid",
          "description": "가입 계정 UUID. 계정이 없으면 null."
        },
        "membership": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/OpsUserTeamMembership"
            },
            {
              "type": "null"
            }
          ],
          "description": "org_id가 요청되고 계정이 있을 때의 현재 팀 소속. 그 외에는 null."
        }
      },
      "required": [
        "user_id",
        "membership"
      ],
      "additionalProperties": false
    },
    "OpsTeamCreate": {
      "type": "object",
      "description": "팀 등록; 초기 팀 관리자 지정",
      "properties": {
        "name": {
          "type": "string",
          "description": "공백 제거 후 1~100자",
          "minLength": 1,
          "maxLength": 100
        },
        "initial_admin_user_id": {
          "type": "string",
          "description": "운영 등록 절차에서 확인한 유효 가입자의 UUID",
          "format": "uuid"
        }
      },
      "required": [
        "name",
        "initial_admin_user_id"
      ],
      "additionalProperties": false
    },
    "OpsTeamRetire": {
      "type": "object",
      "description": "팀 제거",
      "properties": {
        "expected_revision": {
          "type": "integer",
          "description": "조회한 팀 변경 버전",
          "format": "int64",
          "minimum": 1
        }
      },
      "required": [
        "expected_revision"
      ],
      "additionalProperties": false
    },
    "OpsMembershipSet": {
      "type": "object",
      "description": "팀 구성원/관리자 변경",
      "properties": {
        "expected_revision": {
          "type": "integer",
          "description": "조회한 팀 변경 버전",
          "format": "int64",
          "minimum": 1
        },
        "expected_state": {
          "type": "string",
          "description": "현재 소속 상태",
          "enum": [
            "absent",
            "inactive",
            "member",
            "admin"
          ]
        },
        "state": {
          "type": "string",
          "description": "목표 소속 상태",
          "enum": [
            "inactive",
            "member",
            "admin"
          ]
        }
      },
      "required": [
        "expected_revision",
        "expected_state",
        "state"
      ],
      "additionalProperties": false
    },
    "OpsAiUsage": {
      "type": "object",
      "description": "선택한 UTC 기간의 AI 사용량",
      "properties": {
        "confirmed_input_tokens": {
          "type": "integer",
          "description": "확인 입력 토큰",
          "format": "int64",
          "minimum": 0
        },
        "confirmed_output_tokens": {
          "type": "integer",
          "description": "확인 출력 토큰",
          "format": "int64",
          "minimum": 0
        },
        "confirmed_cost_microusd": {
          "type": "integer",
          "description": "확인 비용 micro-USD",
          "format": "int64",
          "minimum": 0
        },
        "reserved_cost_microusd": {
          "type": "integer",
          "description": "reserved/unknown의 미정산 예약 비용",
          "format": "int64",
          "minimum": 0
        },
        "unknown_attempt_count": {
          "type": "integer",
          "description": "사용량 미확인 시도 수",
          "format": "int64",
          "minimum": 0
        }
      },
      "required": [
        "confirmed_input_tokens",
        "confirmed_output_tokens",
        "confirmed_cost_microusd",
        "reserved_cost_microusd",
        "unknown_attempt_count"
      ],
      "additionalProperties": false
    },
    "OpsStorageUsage": {
      "type": "object",
      "description": "기준 시각의 논리 저장량",
      "properties": {
        "used_bytes": {
          "type": "integer",
          "description": "유효 논리 참조의 파일 크기 합; 물리 사용량 아님",
          "format": "int64",
          "minimum": 0
        },
        "reserved_bytes": {
          "type": "integer",
          "description": "유효 미정산 업로드 예약 바이트",
          "format": "int64",
          "minimum": 0
        }
      },
      "required": [
        "used_bytes",
        "reserved_bytes"
      ],
      "additionalProperties": false
    },
    "OpsUserAiUsage": {
      "type": "object",
      "description": "사용자 한 명의 기간별 AI 사용량. 팀별 합계와 개인 업무 원문은 포함하지 않는다.",
      "properties": {
        "user_id": {
          "type": "string",
          "format": "uuid",
          "description": "조회한 활성 사용자 ID"
        },
        "period_start": {
          "type": "string",
          "format": "date-time",
          "description": "조회 기간 시작 포함"
        },
        "period_end": {
          "type": "string",
          "format": "date-time",
          "description": "조회 기간 종료 미포함"
        },
        "as_of": {
          "type": "string",
          "format": "date-time",
          "description": "UTC DB 집계 기준 시각"
        },
        "coverage": {
          "type": "string",
          "enum": [
            "complete",
            "partial"
          ],
          "description": "조회 기간의 개인 귀속 완전성; 부분 집계는 추측해 배분하지 않는다."
        },
        "ai": {
          "$ref": "#/components/schemas/OpsAiUsage"
        }
      },
      "required": [
        "user_id",
        "period_start",
        "period_end",
        "as_of",
        "coverage",
        "ai"
      ],
      "additionalProperties": false
    },
    "OpsPhysicalStorage": {
      "description": "S3 실측 물리 바이트와 측정 시각. 미확인은 null이며 예약량을 포함하지 않는다.",
      "oneOf": [
        {
          "type": "object",
          "required": [
            "status",
            "bytes",
            "as_of"
          ],
          "properties": {
            "status": {
              "const": "available"
            },
            "bytes": {
              "type": "integer",
              "format": "int64",
              "minimum": 0
            },
            "as_of": {
              "type": "string",
              "format": "date-time"
            }
          },
          "additionalProperties": false
        },
        {
          "type": "object",
          "required": [
            "status",
            "bytes",
            "as_of"
          ],
          "properties": {
            "status": {
              "const": "unavailable"
            },
            "bytes": {
              "type": "null"
            },
            "as_of": {
              "type": "null"
            }
          },
          "additionalProperties": false
        }
      ]
    },
    "OpsUsage": {
      "description": "조회 범위별 서비스·개인 논리 사용량 또는 팀 필터. 물리 사용량은 서비스 범위에서 별도 제공한다.",
      "oneOf": [
        {
          "type": "object",
          "required": [
            "scope",
            "as_of",
            "storage",
            "physical"
          ],
          "properties": {
            "scope": {
              "const": "service"
            },
            "as_of": {
              "type": "string",
              "format": "date-time"
            },
            "storage": {
              "$ref": "#/components/schemas/OpsStorageUsage"
            },
            "physical": {
              "$ref": "#/components/schemas/OpsPhysicalStorage"
            }
          },
          "additionalProperties": false
        },
        {
          "type": "object",
          "required": [
            "scope",
            "as_of",
            "user_id",
            "storage"
          ],
          "properties": {
            "scope": {
              "const": "user"
            },
            "as_of": {
              "type": "string",
              "format": "date-time"
            },
            "user_id": {
              "type": "string",
              "format": "uuid"
            },
            "storage": {
              "$ref": "#/components/schemas/OpsStorageUsage"
            }
          },
          "additionalProperties": false
        },
        {
          "type": "object",
          "required": [
            "scope",
            "as_of",
            "org_id",
            "single_team",
            "multi_team"
          ],
          "properties": {
            "scope": {
              "const": "team"
            },
            "as_of": {
              "type": "string",
              "format": "date-time"
            },
            "org_id": {
              "type": "string",
              "format": "uuid"
            },
            "single_team": {
              "$ref": "#/components/schemas/OpsStorageUsage"
            },
            "multi_team": {
              "$ref": "#/components/schemas/OpsStorageUsage"
            }
          },
          "additionalProperties": false
        }
      ]
    },
    "Key": {
      "type": "string",
      "pattern": "^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,127}$"
    },
    "OwnerRef": {
      "oneOf": [
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "user"
            },
            "user_id": {
              "type": "string",
              "format": "uuid"
            }
          },
          "required": [
            "kind",
            "user_id"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "company"
            },
            "company_id": {
              "type": "string",
              "format": "uuid"
            }
          },
          "required": [
            "kind",
            "company_id"
          ],
          "additionalProperties": false
        }
      ]
    },
    "TemplateOwner": {
      "oneOf": [
        {
          "$ref": "#/components/schemas/OwnerRef"
        },
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "public"
            }
          },
          "required": [
            "kind"
          ],
          "additionalProperties": false
        }
      ]
    },
    "WorkContext": {
      "oneOf": [
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "personal"
            }
          },
          "required": [
            "kind"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "team"
            },
            "org_id": {
              "type": "string",
              "format": "uuid"
            }
          },
          "required": [
            "kind",
            "org_id"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "company"
            },
            "company_id": {
              "type": "string",
              "format": "uuid"
            },
            "org_id": {
              "anyOf": [
                {
                  "type": "string",
                  "format": "uuid"
                },
                {
                  "type": "null"
                }
              ]
            }
          },
          "required": [
            "kind",
            "company_id",
            "org_id"
          ],
          "additionalProperties": false
        }
      ]
    },
    "CompletionPolicy": {
      "type": "string",
      "enum": [
        "private_finalize",
        "independent_review"
      ]
    },
    "Style": {
      "type": "object",
      "properties": {
        "text_align": {
          "type": "string",
          "enum": [
            "left",
            "center",
            "right",
            "justify"
          ]
        },
        "vertical_align": {
          "type": "string",
          "enum": [
            "top",
            "middle",
            "bottom"
          ]
        },
        "font_size_pt": {
          "type": "number",
          "minimum": 8,
          "maximum": 48
        },
        "line_height": {
          "type": "number",
          "minimum": 1,
          "maximum": 3
        },
        "padding_pt": {
          "type": "number",
          "minimum": 0,
          "maximum": 24
        },
        "padding_x_pt": {
          "description": "표 머리글과 본문 셀의 좌우 여백(pt). 생략하면 padding_pt를 사용한다. 사용자가 전체 여백을 지정하면 동일 범위에 별도 좌우 여백 지정이 없는 한 좌우에도 적용한다.",
          "type": "number",
          "minimum": 0,
          "maximum": 24
        },
        "paragraph_gap_pt": {
          "description": "본문 작성 필드의 명시적 개행에만 추가하는 문단 간격(pt). 생략하면 0이며 자동 줄바꿈에는 적용하지 않는다.",
          "type": "number",
          "minimum": 0,
          "maximum": 36
        },
        "space_after_pt": {
          "type": "number",
          "minimum": 0,
          "maximum": 36
        },
        "foreground": {
          "type": "string",
          "pattern": "^#[0-9A-Fa-f]{6}$"
        },
        "background": {
          "type": "string",
          "pattern": "^#[0-9A-Fa-f]{6}$"
        },
        "bold": {
          "type": "boolean"
        },
        "italic": {
          "type": "boolean"
        },
        "column_width_pct": {
          "type": "number",
          "exclusiveMinimum": 0,
          "maximum": 100
        },
        "min_row_height_pt": {
          "type": "number",
          "minimum": 0,
          "maximum": 200
        },
        "border_color": {
          "type": "string",
          "pattern": "^#[0-9A-Fa-f]{6}$"
        },
        "border_width_pt": {
          "type": "number",
          "minimum": 0,
          "maximum": 4
        },
        "border_style": {
          "type": "string",
          "enum": [
            "solid",
            "dashed",
            "dotted",
            "none"
          ]
        },
        "first_paragraph_style": {
          "description": "Explicit presentation override for the first nonempty newline-delimited paragraph of a field. Automatic wrapping stays within that paragraph. Text, numbers and editing permissions remain unchanged. Omission preserves legacy rendering.",
          "type": "object",
          "properties": {
            "foreground": {
              "type": "string",
              "pattern": "^#[0-9A-Fa-f]{6}$"
            },
            "bold": {
              "type": "boolean"
            },
            "font_size_pt": {
              "type": "number",
              "minimum": 8,
              "maximum": 48
            },
            "line_height": {
              "type": "number",
              "minimum": 1,
              "maximum": 3
            }
          },
          "minProperties": 1,
          "additionalProperties": false
        },
        "border_bottom_color": {
          "type": "string",
          "pattern": "^#[0-9A-Fa-f]{6}$",
          "description": "문단 또는 셀의 아래쪽 구분선 색상. 텍스트 영역의 실제 폭을 따르며 사방 테두리와 구별한다."
        },
        "border_bottom_width_pt": {
          "type": "number",
          "minimum": 0,
          "maximum": 3,
          "description": "아래쪽 구분선 굵기(pt). 0이면 선을 표시하지 않는다. 생략 시 기존 출력 유지."
        }
      },
      "required": [],
      "additionalProperties": false,
      "allOf": [
        {
          "if": {
            "required": [
              "border_bottom_color"
            ]
          },
          "then": {
            "required": [
              "border_bottom_width_pt"
            ]
          }
        },
        {
          "if": {
            "required": [
              "border_bottom_width_pt"
            ]
          },
          "then": {
            "required": [
              "border_bottom_color"
            ]
          }
        }
      ]
    },
    "DataRef": {
      "type": "object",
      "properties": {
        "origin": {
          "type": "string",
          "enum": [
            "facts",
            "authored"
          ]
        },
        "field_id": {
          "$ref": "#/components/schemas/Key"
        }
      },
      "required": [
        "origin",
        "field_id"
      ],
      "additionalProperties": false
    },
    "CellBinding": {
      "oneOf": [
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "row"
            },
            "field_id": {
              "$ref": "#/components/schemas/Key"
            }
          },
          "required": [
            "kind",
            "field_id"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "authored_overlay"
            },
            "field_id": {
              "$ref": "#/components/schemas/Key"
            },
            "column_id": {
              "$ref": "#/components/schemas/Key"
            }
          },
          "required": [
            "kind",
            "field_id",
            "column_id"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "fixed"
            },
            "text": {
              "type": "string",
              "maxLength": 20000
            }
          },
          "required": [
            "kind",
            "text"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "field"
            },
            "ref": {
              "$ref": "#/components/schemas/DataRef"
            }
          },
          "required": [
            "kind",
            "ref"
          ],
          "additionalProperties": false
        }
      ]
    },
    "Column": {
      "type": "object",
      "properties": {
        "id": {
          "$ref": "#/components/schemas/Key"
        },
        "title": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        },
        "binding": {
          "$ref": "#/components/schemas/CellBinding"
        },
        "role": {
          "type": "string",
          "enum": [
            "authored",
            "fact",
            "fixed"
          ]
        },
        "style": {
          "$ref": "#/components/schemas/Style"
        },
        "fixed_decimals_by_unit": {
          "type": "object",
          "additionalProperties": {
            "type": "integer",
            "minimum": 0,
            "maximum": 8
          },
          "maxProperties": 32
        },
        "fixed_decimals": {
          "type": "integer",
          "minimum": 0,
          "maximum": 8,
          "description": "Exact decimals explicitly required by the source field. Apply HALF_UP once at display and retain trailing zeros. The legacy one-decimal cap applies only without this option."
        },
        "display_decimals": {
          "type": "integer",
          "minimum": 0,
          "maximum": 8,
          "description": "Requested display precision for declared numeric values. Unless fixed_decimals is specified, newly rendered reports cap precision at one decimal, round decimal half away from zero, and omit trailing zeros. Explicit zero remains zero. Historical values 2..8 remain schema-valid for immutable versions; facts, units, provenance and edit values are unchanged."
        },
        "row_bindings": {
          "type": "object",
          "propertyNames": {
            "$ref": "#/components/schemas/Key"
          },
          "additionalProperties": {
            "$ref": "#/components/schemas/CellBinding"
          },
          "maxProperties": 1000,
          "description": "Explicit source-cell bindings by stable base row ID. Overrides binding only on that row; references must name declared fields. Never used to authorize custom cells on protected source columns."
        },
        "thousands_separator": {
          "type": "boolean",
          "description": "Display numeric values with grouping separators. Does not change the canonical fact value, unit, provenance or edit permission."
        },
        "show_positive_sign": {
          "type": "boolean"
        },
        "negative_foreground": {
          "type": "string",
          "pattern": "^#[0-9A-Fa-f]{6}$",
          "description": "Optional negative-value text color for a declared numeric cell. Compare the canonical available value before display rounding. Zero, positive and unavailable values retain the base style. Authored prose is never parsed to infer a sign. Explicit user style overrides remain."
        },
        "prefix_fact_column": {
          "$ref": "#/components/schemas/Key"
        },
        "prefix_separator": {
          "type": "string",
          "maxLength": 32,
          "description": "Explicit separator between a readonly factual prefix and the editable cell body. Required by binding validation when prefix_fact_column is set. Does not move the two parts into separate rows or columns."
        },
        "title_fact_id": {
          "$ref": "#/components/schemas/Key"
        },
        "not_applicable_marker": {
          "type": "string",
          "enum": [
            "—"
          ]
        },
        "suffix_fact_column": {
          "$ref": "#/components/schemas/Key"
        },
        "short_date_separator": {
          "type": "string",
          "enum": [
            ".",
            "/",
            "-"
          ]
        },
        "display_unit_label": {
          "type": "string",
          "maxLength": 16,
          "description": "셀의 명시적 단위 접미사. 빈 문자열은 헤더에 단위가 있어 반복 표시하지 않음, 생략 시 기존 자동 표기를 유지한다.",
          "anyOf": [
            {
              "const": ""
            },
            {
              "pattern": "\\S"
            }
          ]
        },
        "not_observed_marker": {
          "type": "string",
          "enum": [
            "—"
          ],
          "description": "Explicit display for not_observed cells only. Omission retains the legacy marker; underlying status/value and zero semantics remain unchanged."
        }
      },
      "required": [
        "id",
        "title",
        "binding",
        "role",
        "style"
      ],
      "additionalProperties": false
    },
    "SourceAnchor": {
      "type": "object",
      "properties": {
        "page": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "element_ids": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Key"
          },
          "maxItems": 1000,
          "uniqueItems": true
        }
      },
      "required": [
        "page"
      ],
      "additionalProperties": false
    },
    "Block": {
      "oneOf": [
        {
          "type": "object",
          "properties": {
            "id": {
              "$ref": "#/components/schemas/Key"
            },
            "visibility_group": {
              "$ref": "#/components/schemas/Key"
            },
            "required_display": {
              "type": "boolean"
            },
            "style": {
              "$ref": "#/components/schemas/Style"
            },
            "source_anchor": {
              "$ref": "#/components/schemas/SourceAnchor"
            },
            "kind": {
              "const": "fixed"
            },
            "text": {
              "type": "string",
              "maxLength": 20000
            },
            "level": {
              "type": "string",
              "enum": [
                "heading",
                "paragraph",
                "caption"
              ]
            }
          },
          "required": [
            "id",
            "visibility_group",
            "required_display",
            "style",
            "kind",
            "text",
            "level"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "id": {
              "$ref": "#/components/schemas/Key"
            },
            "visibility_group": {
              "$ref": "#/components/schemas/Key"
            },
            "required_display": {
              "type": "boolean"
            },
            "style": {
              "$ref": "#/components/schemas/Style"
            },
            "source_anchor": {
              "$ref": "#/components/schemas/SourceAnchor"
            },
            "kind": {
              "const": "field"
            },
            "binding": {
              "$ref": "#/components/schemas/DataRef"
            },
            "label": {
              "type": "string",
              "maxLength": 20000
            },
            "level": {
              "type": "string",
              "enum": [
                "heading",
                "paragraph",
                "metric",
                "caption"
              ]
            },
            "fixed_decimals": {
              "type": "integer",
              "minimum": 0,
              "maximum": 8,
              "description": "Exact decimals explicitly required by the source field. Apply HALF_UP once at display and retain trailing zeros. The legacy one-decimal cap applies only without this option."
            },
            "display_decimals": {
              "type": "integer",
              "minimum": 0,
              "maximum": 8,
              "description": "Requested display precision for declared numeric values. Unless fixed_decimals is specified, newly rendered reports cap precision at one decimal, round decimal half away from zero, and omit trailing zeros. Explicit zero remains zero. Historical values 2..8 remain schema-valid for immutable versions; facts, units, provenance and edit values are unchanged."
            },
            "display_time": {
              "type": "boolean",
              "description": "날짜와 함께 관측 시각과 시간대도 표시합니다. 원자료의 날짜와 시각은 변경하지 않습니다."
            },
            "display_unit_label": {
              "type": "string",
              "minLength": 1,
              "maxLength": 16,
              "description": "Explicit source metric unit presentation such as \" 명\", \" 건\" or \" %\". Replaces the default unit suffix in displayed field text for available nonempty values. Does not alter facts, canonical units, evidence or table values. Missing/unobserved status labels receive no suffix.",
              "pattern": "\\S"
            },
            "label_placement": {
              "type": "string",
              "enum": [
                "block",
                "inline"
              ],
              "description": "Inline keeps the fixed label and editable value in one wrapping paragraph."
            },
            "date_presentation": {
              "type": "string",
              "enum": [
                "kst_timestamp",
                "inclusive_end_day",
                "dotted_day",
                "inclusive_end_dotted",
                "month_day_dotted",
                "inclusive_end_month_day_dotted"
              ]
            },
            "minimum_integer_digits": {
              "type": "integer",
              "minimum": 1,
              "maximum": 12
            },
            "thousands_separator": {
              "type": "boolean"
            },
            "show_positive_sign": {
              "type": "boolean"
            }
          },
          "required": [
            "id",
            "visibility_group",
            "required_display",
            "style",
            "kind",
            "binding",
            "label",
            "level"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "id": {
              "$ref": "#/components/schemas/Key"
            },
            "visibility_group": {
              "$ref": "#/components/schemas/Key"
            },
            "required_display": {
              "type": "boolean"
            },
            "style": {
              "$ref": "#/components/schemas/Style"
            },
            "source_anchor": {
              "$ref": "#/components/schemas/SourceAnchor"
            },
            "kind": {
              "const": "table"
            },
            "title": {
              "type": "string",
              "maxLength": 20000
            },
            "row_source": {
              "$ref": "#/components/schemas/DataRef"
            },
            "columns": {
              "type": "array",
              "items": {
                "$ref": "#/components/schemas/Column"
              },
              "maxItems": 32,
              "minItems": 1
            },
            "repeat_header": {
              "type": "boolean"
            },
            "empty_policy": {
              "type": "string",
              "enum": [
                "empty_message",
                "hide"
              ]
            },
            "group_by_field": {
              "anyOf": [
                {
                  "$ref": "#/components/schemas/Key"
                },
                {
                  "type": "null"
                }
              ]
            },
            "dynamic_columns": {
              "type": "object",
              "properties": {
                "source": {
                  "type": "object",
                  "properties": {
                    "origin": {
                      "const": "facts"
                    },
                    "field_id": {
                      "$ref": "#/components/schemas/Key"
                    }
                  },
                  "required": [
                    "origin",
                    "field_id"
                  ],
                  "additionalProperties": false
                },
                "title_field": {
                  "$ref": "#/components/schemas/Key"
                },
                "style": {
                  "$ref": "#/components/schemas/Style"
                },
                "highlight": {
                  "type": "object",
                  "properties": {
                    "field_id": {
                      "$ref": "#/components/schemas/Key"
                    },
                    "equals": {
                      "type": "integer"
                    },
                    "style": {
                      "$ref": "#/components/schemas/Style"
                    }
                  },
                  "required": [
                    "field_id",
                    "equals",
                    "style"
                  ],
                  "additionalProperties": false
                },
                "display_decimals": {
                  "type": "integer",
                  "minimum": 0,
                  "maximum": 8,
                  "description": "Requested display precision for declared numeric values. Unless fixed_decimals is specified, newly rendered reports cap precision at one decimal, round decimal half away from zero, and omit trailing zeros. Explicit zero remains zero. Historical values 2..8 remain schema-valid for immutable versions; facts, units, provenance and edit values are unchanged."
                },
                "fixed_decimals": {
                  "type": "integer",
                  "minimum": 0,
                  "maximum": 8,
                  "description": "Exact decimals explicitly required by the source field. Apply HALF_UP once at display and retain trailing zeros. The legacy one-decimal cap applies only without this option."
                },
                "display_unit_label": {
                  "type": "string",
                  "maxLength": 16,
                  "description": "셀의 명시적 단위 접미사. 빈 문자열은 헤더에 단위가 있어 반복 표시하지 않음, 생략 시 기존 자동 표기를 유지한다.",
                  "anyOf": [
                    {
                      "const": ""
                    },
                    {
                      "pattern": "\\S"
                    }
                  ]
                },
                "show_positive_sign": {
                  "type": "boolean"
                },
                "thousands_separator": {
                  "type": "boolean",
                  "description": "Display numeric values with grouping separators. Does not change the canonical fact value, unit, provenance or edit permission."
                }
              },
              "required": [
                "source",
                "title_field",
                "style"
              ],
              "additionalProperties": false,
              "description": "Declared facts-backed columns. Each source row ID is the column ID and the main fact-row cell key. Columns retain fact protection and use the existing table edit and transpose engines; no values or roles are inferred from labels."
            }
          },
          "required": [
            "id",
            "visibility_group",
            "required_display",
            "style",
            "kind",
            "title",
            "row_source",
            "columns",
            "repeat_header",
            "empty_policy"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "id": {
              "$ref": "#/components/schemas/Key"
            },
            "visibility_group": {
              "$ref": "#/components/schemas/Key"
            },
            "required_display": {
              "type": "boolean"
            },
            "style": {
              "$ref": "#/components/schemas/Style"
            },
            "source_anchor": {
              "$ref": "#/components/schemas/SourceAnchor"
            },
            "kind": {
              "const": "chart"
            },
            "title": {
              "type": "string",
              "maxLength": 20000
            },
            "chart_kind": {
              "type": "string",
              "enum": [
                "bar",
                "line",
                "bubble",
                "stacked_bar",
                "interval",
                "heatmap",
                "composition",
                "inline_bars",
                "waterfall"
              ]
            },
            "row_source": {
              "$ref": "#/components/schemas/DataRef"
            },
            "x_field": {
              "$ref": "#/components/schemas/Key"
            },
            "y_fields": {
              "type": "array",
              "items": {
                "$ref": "#/components/schemas/Key"
              },
              "maxItems": 8,
              "minItems": 1
            },
            "size_field": {
              "anyOf": [
                {
                  "$ref": "#/components/schemas/Key"
                },
                {
                  "type": "null"
                }
              ]
            },
            "series_field": {
              "anyOf": [
                {
                  "$ref": "#/components/schemas/Key"
                },
                {
                  "type": "null"
                }
              ]
            },
            "x_label": {
              "type": "string",
              "maxLength": 20000
            },
            "y_label": {
              "type": "string",
              "maxLength": 20000
            },
            "empty_policy": {
              "type": "string",
              "enum": [
                "empty_message",
                "hide"
              ]
            },
            "series_labels": {
              "type": "array",
              "items": {
                "oneOf": [
                  {
                    "type": "string",
                    "maxLength": 200
                  },
                  {
                    "$ref": "#/components/schemas/DataRef"
                  }
                ]
              },
              "maxItems": 32,
              "description": "y_fields와 같은 순서의 원본 계열 이름. 고정 문자열 또는 선언된 데이터 참조로 바인딩한다."
            },
            "y_label_fact_id": {
              "$ref": "#/components/schemas/Key"
            },
            "secondary_point_label_field": {
              "$ref": "#/components/schemas/Key",
              "description": "Readonly text fact rendered in a separate right-hand value column for a one-series horizontal bar or magnitude track. Primary point_label_field stays at the declared bar-end position. Missing values remain unavailable, never zero. Omission preserves old output."
            },
            "point_label_field": {
              "$ref": "#/components/schemas/Key",
              "description": "선언한 행 텍스트 필드의 값 라벨. 숫자 좌표·단위·분모와 별도로 바인딩하며 미지정 시 기존 표현을 유지한다."
            },
            "observation_state_field": {
              "$ref": "#/components/schemas/Key",
              "description": "Explicitoptional rowtextfield for pointobservation state complete/partial; nullunknown, no stringpatterninference."
            },
            "observation_note_field": {
              "$ref": "#/components/schemas/Key",
              "description": "Optionaldeclared readonlytextcell usedasobservationbandnote, notvalue label."
            },
            "x_tick_priority_field": {
              "$ref": "#/components/schemas/Key",
              "description": "Optional readonly boolean fact-row field explicitly marking important categorical X ticks (for example a calendar boundary). True keeps its tick even when the selected stride would omit it. No label/string inference and no value/axis/order changes."
            }
          },
          "required": [
            "id",
            "visibility_group",
            "required_display",
            "style",
            "kind",
            "title",
            "chart_kind",
            "row_source",
            "x_field",
            "y_fields",
            "size_field",
            "series_field",
            "x_label",
            "y_label",
            "empty_policy"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "id": {
              "$ref": "#/components/schemas/Key"
            },
            "visibility_group": {
              "$ref": "#/components/schemas/Key"
            },
            "required_display": {
              "type": "boolean"
            },
            "style": {
              "$ref": "#/components/schemas/Style"
            },
            "source_anchor": {
              "$ref": "#/components/schemas/SourceAnchor"
            },
            "kind": {
              "const": "repeat"
            },
            "title": {
              "type": "string",
              "maxLength": 20000
            },
            "row_source": {
              "$ref": "#/components/schemas/DataRef"
            },
            "item_blocks": {
              "type": "array",
              "items": {
                "$ref": "#/components/schemas/RepeatItem"
              },
              "maxItems": 40,
              "minItems": 1
            },
            "section_headings": {
              "type": "object",
              "properties": {
                "primary_rows": {
                  "$ref": "#/components/schemas/Key"
                },
                "primary_heading": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 180
                },
                "following_heading": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 180
                },
                "items_per_section": {
                  "type": "integer",
                  "minimum": 1,
                  "maximum": 100
                },
                "heading_style": {
                  "$ref": "#/components/schemas/Style"
                },
                "caption": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 180
                },
                "caption_style": {
                  "$ref": "#/components/schemas/Style"
                },
                "footer": {
                  "type": "object",
                  "properties": {
                    "text": {
                      "type": "string",
                      "minLength": 1
                    },
                    "style": {
                      "$ref": "#/components/schemas/Style"
                    }
                  },
                  "required": [
                    "text",
                    "style"
                  ],
                  "additionalProperties": false,
                  "description": "A fixed source note after the final item of each section, including the last partial section. Primary and following section boundaries are evaluated independently. Rendered after item content with a stable bound block ID."
                }
              },
              "required": [
                "primary_rows",
                "primary_heading",
                "following_heading",
                "items_per_section",
                "heading_style",
                "caption",
                "caption_style"
              ],
              "additionalProperties": false,
              "description": "Consecutive primary items follow the authored primary row count. Preserve item order. Group numbers count sections, never physical pages."
            }
          },
          "required": [
            "id",
            "visibility_group",
            "required_display",
            "style",
            "kind",
            "title",
            "row_source",
            "item_blocks"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "id": {
              "$ref": "#/components/schemas/Key"
            },
            "visibility_group": {
              "$ref": "#/components/schemas/Key"
            },
            "required_display": {
              "type": "boolean"
            },
            "style": {
              "$ref": "#/components/schemas/Style"
            },
            "source_anchor": {
              "$ref": "#/components/schemas/SourceAnchor"
            },
            "kind": {
              "const": "image"
            },
            "asset_key": {
              "$ref": "#/components/schemas/Key"
            },
            "alt": {
              "type": "string",
              "minLength": 1,
              "maxLength": 200
            },
            "width_pct": {
              "type": "number",
              "exclusiveMinimum": 0,
              "maximum": 100
            }
          },
          "required": [
            "id",
            "visibility_group",
            "required_display",
            "style",
            "kind",
            "asset_key",
            "alt",
            "width_pct"
          ],
          "additionalProperties": false
        }
      ]
    },
    "RepeatItem": {
      "oneOf": [
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "field"
            },
            "id": {
              "$ref": "#/components/schemas/Key"
            },
            "field_id": {
              "$ref": "#/components/schemas/Key"
            },
            "label": {
              "type": "string",
              "maxLength": 20000
            },
            "level": {
              "type": "string",
              "enum": [
                "heading",
                "paragraph",
                "caption"
              ]
            },
            "binding": {
              "$ref": "#/components/schemas/CellBinding"
            },
            "role": {
              "type": "string",
              "enum": [
                "authored",
                "fact",
                "fixed"
              ]
            },
            "style": {
              "$ref": "#/components/schemas/Style"
            },
            "display_decimals": {
              "type": "integer",
              "minimum": 0,
              "maximum": 8,
              "description": "Requested display precision for declared numeric values. Unless fixed_decimals is specified, newly rendered reports cap precision at one decimal, round decimal half away from zero, and omit trailing zeros. Explicit zero remains zero. Historical values 2..8 remain schema-valid for immutable versions; facts, units, provenance and edit values are unchanged."
            },
            "thousands_separator": {
              "type": "boolean"
            },
            "label_placement": {
              "type": "string",
              "enum": [
                "block",
                "inline"
              ],
              "description": "Inline keeps the fixed label and editable value in one wrapping paragraph."
            },
            "inline_separator": {
              "type": "string",
              "minLength": 1,
              "maxLength": 12
            },
            "style_when": {
              "type": "object",
              "properties": {
                "fact_field_id": {
                  "$ref": "#/components/schemas/Key"
                },
                "equals": {
                  "type": "string",
                  "maxLength": 20000
                },
                "style": {
                  "$ref": "#/components/schemas/Style"
                }
              },
              "required": [
                "fact_field_id",
                "equals",
                "style"
              ],
              "additionalProperties": false,
              "description": "Optional style override matched to a declared immutable fact in the same fact-backed repeat row. Authored text stays fully editable; user style overrides remain last."
            }
          },
          "required": [
            "kind",
            "id",
            "label",
            "level"
          ],
          "additionalProperties": false,
          "oneOf": [
            {
              "required": [
                "field_id"
              ],
              "not": {
                "anyOf": [
                  {
                    "required": [
                      "binding"
                    ]
                  },
                  {
                    "required": [
                      "role"
                    ]
                  }
                ]
              }
            },
            {
              "required": [
                "binding",
                "role"
              ],
              "not": {
                "required": [
                  "field_id"
                ]
              }
            }
          ]
        },
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "child_table"
            },
            "id": {
              "$ref": "#/components/schemas/Key"
            },
            "style": {
              "$ref": "#/components/schemas/Style"
            },
            "title": {
              "type": "string",
              "maxLength": 20000
            },
            "row_source": {
              "$ref": "#/components/schemas/DataRef"
            },
            "parent_field_id": {
              "$ref": "#/components/schemas/Key"
            },
            "columns": {
              "type": "array",
              "items": {
                "$ref": "#/components/schemas/Column"
              },
              "maxItems": 32,
              "minItems": 1
            },
            "repeat_header": {
              "type": "boolean"
            },
            "dynamic_columns": {
              "type": "object",
              "properties": {
                "source": {
                  "type": "object",
                  "properties": {
                    "origin": {
                      "const": "facts"
                    },
                    "field_id": {
                      "$ref": "#/components/schemas/Key"
                    }
                  },
                  "required": [
                    "origin",
                    "field_id"
                  ],
                  "additionalProperties": false
                },
                "title_field": {
                  "$ref": "#/components/schemas/Key"
                },
                "style": {
                  "$ref": "#/components/schemas/Style"
                },
                "highlight": {
                  "type": "object",
                  "properties": {
                    "field_id": {
                      "$ref": "#/components/schemas/Key"
                    },
                    "equals": {
                      "type": "integer"
                    },
                    "style": {
                      "$ref": "#/components/schemas/Style"
                    }
                  },
                  "required": [
                    "field_id",
                    "equals",
                    "style"
                  ],
                  "additionalProperties": false
                },
                "display_decimals": {
                  "type": "integer",
                  "minimum": 0,
                  "maximum": 8,
                  "description": "Requested display precision for declared numeric values. Unless fixed_decimals is specified, newly rendered reports cap precision at one decimal, round decimal half away from zero, and omit trailing zeros. Explicit zero remains zero. Historical values 2..8 remain schema-valid for immutable versions; facts, units, provenance and edit values are unchanged."
                },
                "fixed_decimals": {
                  "type": "integer",
                  "minimum": 0,
                  "maximum": 8,
                  "description": "Exact decimals explicitly required by the source field. Apply HALF_UP once at display and retain trailing zeros. The legacy one-decimal cap applies only without this option."
                },
                "display_unit_label": {
                  "type": "string",
                  "maxLength": 16,
                  "description": "셀의 명시적 단위 접미사. 빈 문자열은 헤더에 단위가 있어 반복 표시하지 않음, 생략 시 기존 자동 표기를 유지한다.",
                  "anyOf": [
                    {
                      "const": ""
                    },
                    {
                      "pattern": "\\S"
                    }
                  ]
                },
                "show_positive_sign": {
                  "type": "boolean"
                },
                "thousands_separator": {
                  "type": "boolean",
                  "description": "Display numeric values with grouping separators. Does not change the canonical fact value, unit, provenance or edit permission."
                }
              },
              "required": [
                "source",
                "title_field",
                "style"
              ],
              "additionalProperties": false,
              "description": "Declared facts-backed columns. Each source row ID is the column ID and the main fact-row cell key. Columns retain fact protection and use the existing table edit and transpose engines; no values or roles are inferred from labels."
            }
          },
          "required": [
            "kind",
            "id",
            "title",
            "row_source",
            "parent_field_id",
            "columns",
            "repeat_header"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "id": {
              "$ref": "#/components/schemas/Key"
            },
            "style": {
              "$ref": "#/components/schemas/Style"
            },
            "kind": {
              "const": "child_chart"
            },
            "title": {
              "type": "string",
              "maxLength": 20000
            },
            "chart_kind": {
              "type": "string",
              "enum": [
                "bar",
                "line",
                "bubble",
                "stacked_bar",
                "interval",
                "heatmap",
                "composition",
                "inline_bars",
                "waterfall"
              ]
            },
            "row_source": {
              "$ref": "#/components/schemas/DataRef"
            },
            "x_field": {
              "$ref": "#/components/schemas/Key"
            },
            "y_fields": {
              "type": "array",
              "items": {
                "$ref": "#/components/schemas/Key"
              },
              "maxItems": 8,
              "minItems": 1
            },
            "size_field": {
              "anyOf": [
                {
                  "$ref": "#/components/schemas/Key"
                },
                {
                  "type": "null"
                }
              ]
            },
            "series_field": {
              "anyOf": [
                {
                  "$ref": "#/components/schemas/Key"
                },
                {
                  "type": "null"
                }
              ]
            },
            "x_label": {
              "type": "string",
              "maxLength": 20000
            },
            "y_label": {
              "type": "string",
              "maxLength": 20000
            },
            "empty_policy": {
              "type": "string",
              "enum": [
                "empty_message",
                "hide"
              ]
            },
            "series_labels": {
              "type": "array",
              "items": {
                "oneOf": [
                  {
                    "type": "string",
                    "maxLength": 200
                  },
                  {
                    "$ref": "#/components/schemas/DataRef"
                  }
                ]
              },
              "maxItems": 32,
              "description": "y_fields와 같은 순서의 원본 계열 이름. 고정 문자열 또는 선언된 데이터 참조로 바인딩한다."
            },
            "y_label_fact_id": {
              "$ref": "#/components/schemas/Key"
            },
            "secondary_point_label_field": {
              "$ref": "#/components/schemas/Key",
              "description": "Readonly text fact rendered in a separate right-hand value column for a one-series horizontal bar or magnitude track. Primary point_label_field stays at the declared bar-end position. Missing values remain unavailable, never zero. Omission preserves old output."
            },
            "point_label_field": {
              "$ref": "#/components/schemas/Key",
              "description": "선언한 행 텍스트 필드의 값 라벨. 숫자 좌표·단위·분모와 별도로 바인딩하며 미지정 시 기존 표현을 유지한다."
            },
            "observation_state_field": {
              "$ref": "#/components/schemas/Key",
              "description": "Explicitoptional rowtextfield for pointobservation state complete/partial; nullunknown, no stringpatterninference."
            },
            "observation_note_field": {
              "$ref": "#/components/schemas/Key",
              "description": "Optionaldeclared readonlytextcell usedasobservationbandnote, notvalue label."
            },
            "x_tick_priority_field": {
              "$ref": "#/components/schemas/Key",
              "description": "Optional readonly boolean fact-row field explicitly marking important categorical X ticks (for example a calendar boundary). True keeps its tick even when the selected stride would omit it. No label/string inference and no value/axis/order changes."
            },
            "parent_field_id": {
              "$ref": "#/components/schemas/Key"
            }
          },
          "required": [
            "id",
            "style",
            "kind",
            "title",
            "chart_kind",
            "row_source",
            "x_field",
            "y_fields",
            "size_field",
            "series_field",
            "x_label",
            "y_label",
            "empty_policy",
            "parent_field_id"
          ],
          "additionalProperties": false,
          "description": "A readonly chart for one fact-backed repeat parent. Filter declared child facts by parent_field_id before binding points; preserve the parent item order and all data."
        }
      ]
    },
    "DocumentSpec": {
      "type": "object",
      "properties": {
        "page": {
          "type": "object",
          "properties": {
            "size": {
              "const": "A4"
            },
            "orientation": {
              "type": "string",
              "enum": [
                "portrait",
                "landscape"
              ]
            },
            "margin_pt": {
              "type": "number",
              "minimum": 18,
              "maximum": 72
            },
            "header": {
              "type": "string",
              "maxLength": 20000
            },
            "footer": {
              "type": "string",
              "maxLength": 20000
            },
            "page_numbers": {
              "type": "boolean"
            }
          },
          "required": [
            "size",
            "orientation",
            "margin_pt",
            "header",
            "footer",
            "page_numbers"
          ],
          "additionalProperties": false
        },
        "groups": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "id": {
                "$ref": "#/components/schemas/Key"
              },
              "title": {
                "type": "string",
                "minLength": 1,
                "maxLength": 200
              }
            },
            "required": [
              "id",
              "title"
            ],
            "additionalProperties": false
          },
          "maxItems": 200,
          "minItems": 1
        },
        "blocks": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Block"
          },
          "maxItems": 500,
          "minItems": 1
        },
        "default_style": {
          "$ref": "#/components/schemas/Style"
        }
      },
      "required": [
        "page",
        "groups",
        "blocks",
        "default_style"
      ],
      "additionalProperties": false
    },
    "InputColumn": {
      "type": "object",
      "properties": {
        "name": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        },
        "type": {
          "type": "string",
          "enum": [
            "string",
            "integer",
            "decimal",
            "boolean",
            "datetime",
            "date"
          ]
        },
        "nullable": {
          "type": "boolean"
        },
        "unit": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        }
      },
      "required": [
        "name",
        "type",
        "nullable",
        "unit"
      ],
      "additionalProperties": false
    },
    "InputRole": {
      "type": "object",
      "properties": {
        "id": {
          "$ref": "#/components/schemas/Key"
        },
        "formats": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "csv",
              "json",
              "jsonl",
              "parquet",
              "text_document"
            ]
          },
          "maxItems": 5,
          "minItems": 1,
          "uniqueItems": true
        },
        "columns": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/InputColumn"
          },
          "maxItems": 256
        },
        "key_columns": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 200
          },
          "maxItems": 20,
          "uniqueItems": true
        },
        "time_column": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 1,
              "maxLength": 200
            },
            {
              "type": "null"
            }
          ]
        },
        "timezone": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        },
        "duplicate_policy": {
          "type": "string",
          "enum": [
            "reject",
            "dedupe_identical"
          ]
        },
        "required": {
          "type": "boolean"
        }
      },
      "required": [
        "id",
        "formats",
        "columns",
        "key_columns",
        "time_column",
        "timezone",
        "duplicate_policy",
        "required"
      ],
      "additionalProperties": false
    },
    "FieldRole": {
      "type": "object",
      "properties": {
        "field_id": {
          "$ref": "#/components/schemas/Key"
        },
        "origin": {
          "type": "string",
          "enum": [
            "facts",
            "authored"
          ]
        },
        "meaning": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        },
        "value_type": {
          "type": "string",
          "enum": [
            "integer",
            "decimal",
            "text",
            "boolean",
            "date",
            "datetime",
            "rows"
          ]
        },
        "unit": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        },
        "required_for_completion": {
          "type": "boolean"
        }
      },
      "required": [
        "field_id",
        "origin",
        "meaning",
        "value_type",
        "unit",
        "required_for_completion"
      ],
      "additionalProperties": false
    },
    "InlineSchema": {
      "type": "object",
      "description": "JSON Schema 2020-12. Inline only; no $ref/$dynamicRef, bounded depth/size and keyword allowlist. Semantic validation separate."
    },
    "ActorScope": {
      "type": "object",
      "properties": {
        "owner": {
          "$ref": "#/components/schemas/OwnerRef"
        },
        "context": {
          "$ref": "#/components/schemas/WorkContext"
        },
        "assignee_user_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ]
        },
        "created_by": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ]
        },
        "authz_revision": {
          "type": "integer",
          "minimum": 0,
          "maximum": 9007199254740991
        }
      },
      "required": [
        "owner",
        "context",
        "assignee_user_id",
        "created_by",
        "authz_revision"
      ],
      "additionalProperties": false
    },
    "ExpectedRevision": {
      "type": "object",
      "properties": {
        "expected_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        }
      },
      "required": [
        "expected_revision"
      ],
      "additionalProperties": false
    },
    "Company": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid"
        },
        "name": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        },
        "status": {
          "type": "string",
          "enum": [
            "active",
            "admin_vacant",
            "retired"
          ]
        },
        "revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "authz_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "quota_bytes": {
          "type": "integer",
          "minimum": 0,
          "maximum": 9007199254740991
        },
        "retired_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time"
            },
            {
              "type": "null"
            }
          ]
        },
        "purge_due_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time"
            },
            {
              "type": "null"
            }
          ]
        }
      },
      "required": [
        "id",
        "name",
        "status",
        "revision",
        "authz_revision",
        "quota_bytes",
        "retired_at",
        "purge_due_at"
      ],
      "additionalProperties": false
    },
    "CompanyMember": {
      "type": "object",
      "properties": {
        "user_id": {
          "type": "string",
          "format": "uuid"
        },
        "display_name": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        },
        "active": {
          "type": "boolean"
        },
        "is_admin": {
          "type": "boolean"
        },
        "revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        }
      },
      "required": [
        "user_id",
        "display_name",
        "active",
        "is_admin",
        "revision"
      ],
      "additionalProperties": false
    },
    "CompanyCreate": {
      "type": "object",
      "properties": {
        "name": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        },
        "initial_admin_id": {
          "type": "string",
          "format": "uuid"
        },
        "quota_bytes": {
          "type": "integer",
          "minimum": 0,
          "maximum": 9007199254740991
        }
      },
      "required": [
        "name",
        "initial_admin_id",
        "quota_bytes"
      ],
      "additionalProperties": false
    },
    "CompanyTeam": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid"
        },
        "company_id": {
          "type": "string",
          "format": "uuid"
        },
        "name": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        },
        "revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "status": {
          "type": "string",
          "enum": [
            "active",
            "retired"
          ]
        }
      },
      "required": [
        "id",
        "company_id",
        "name",
        "revision",
        "status"
      ],
      "additionalProperties": false
    },
    "CompanyRetirePreview": {
      "type": "object",
      "properties": {
        "company_id": {
          "type": "string",
          "format": "uuid"
        },
        "expected_company_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "impact_digest": {
          "type": "string",
          "pattern": "^[a-f0-9]{64}$"
        },
        "team_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uuid"
          },
          "maxItems": 500,
          "uniqueItems": true
        },
        "affected_workflows": {
          "type": "integer",
          "minimum": 0,
          "maximum": 9007199254740991
        },
        "affected_assets": {
          "type": "integer",
          "minimum": 0,
          "maximum": 9007199254740991
        },
        "pending_unknown_effects": {
          "type": "integer",
          "minimum": 0,
          "maximum": 9007199254740991
        },
        "expires_at": {
          "type": "string",
          "format": "date-time"
        }
      },
      "required": [
        "company_id",
        "expected_company_revision",
        "impact_digest",
        "team_ids",
        "affected_workflows",
        "affected_assets",
        "pending_unknown_effects",
        "expires_at"
      ],
      "additionalProperties": false
    },
    "CompanyRetireConfirm": {
      "type": "object",
      "properties": {
        "expected_company_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "impact_digest": {
          "type": "string",
          "pattern": "^[a-f0-9]{64}$"
        },
        "disposition": {
          "type": "string",
          "enum": [
            "delete_now",
            "retain_90d"
          ]
        }
      },
      "required": [
        "expected_company_revision",
        "impact_digest",
        "disposition"
      ],
      "additionalProperties": false
    },
    "CompanyPurge": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid"
        },
        "company_id": {
          "type": "string",
          "format": "uuid"
        },
        "status": {
          "type": "string",
          "enum": [
            "pending",
            "running",
            "retry_wait",
            "succeeded",
            "failed"
          ]
        },
        "purge_due_at": {
          "type": "string",
          "format": "date-time"
        }
      },
      "required": [
        "id",
        "company_id",
        "status",
        "purge_due_at"
      ],
      "additionalProperties": false
    },
    "CompanyList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Company"
          },
          "maxItems": 200
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 1,
              "maxLength": 200
            },
            {
              "type": "null"
            }
          ]
        }
      },
      "required": [
        "items",
        "next_cursor"
      ],
      "additionalProperties": false
    },
    "CompanyMemberList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/CompanyMember"
          },
          "maxItems": 200
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 1,
              "maxLength": 200
            },
            {
              "type": "null"
            }
          ]
        }
      },
      "required": [
        "items",
        "next_cursor"
      ],
      "additionalProperties": false
    },
    "CompanyMemberRecovery": {
      "type": "object",
      "properties": {
        "expected_company_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "replacement_admin_id": {
          "type": "string",
          "format": "uuid"
        }
      },
      "required": [
        "expected_company_revision",
        "replacement_admin_id"
      ],
      "additionalProperties": false
    },
    "CompanyAccountImpact": {
      "type": "object",
      "properties": {
        "company_id": {
          "type": "string",
          "format": "uuid"
        },
        "name": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        },
        "last_admin": {
          "type": "boolean"
        },
        "company_assets_retained": {
          "type": "integer",
          "minimum": 0
        },
        "affected_runs": {
          "type": "integer",
          "minimum": 0
        }
      },
      "required": [
        "company_id",
        "name",
        "last_admin",
        "company_assets_retained",
        "affected_runs"
      ],
      "additionalProperties": false
    },
    "CompanyAccountImpactList": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/CompanyAccountImpact"
      },
      "maxItems": 500
    },
    "MyCompany": {
      "type": "object",
      "properties": {
        "company": {
          "$ref": "#/components/schemas/Company"
        },
        "membership": {
          "$ref": "#/components/schemas/CompanyMember"
        },
        "teams": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/CompanyTeam"
          },
          "maxItems": 500
        }
      },
      "required": [
        "company",
        "membership",
        "teams"
      ],
      "additionalProperties": false
    },
    "EditorDefinition": {
      "type": "object",
      "properties": {
        "definition_digest": {
          "type": "string",
          "pattern": "^[0-9a-f]{64}$"
        },
        "authored_schema": {
          "$ref": "#/components/schemas/InlineSchema"
        },
        "fields": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/FieldRole"
          },
          "maxItems": 500
        },
        "document_spec": {
          "$ref": "#/components/schemas/DocumentSpec"
        },
        "scope_schema": {
          "$ref": "#/components/schemas/InlineSchema"
        }
      },
      "required": [
        "definition_digest",
        "authored_schema",
        "fields",
        "document_spec",
        "scope_schema"
      ],
      "additionalProperties": false
    },
    "ScopeValues": {
      "type": "object",
      "propertyNames": {
        "$ref": "#/components/schemas/Key"
      },
      "additionalProperties": {
        "type": [
          "string",
          "integer",
          "boolean",
          "null"
        ]
      },
      "maxProperties": 32
    },
    "ClassificationSummary": {
      "type": "object",
      "properties": {
        "current_classification": {
          "type": "string",
          "enum": [
            "L1",
            "L2",
            "L3"
          ]
        },
        "effective_classification": {
          "type": "string",
          "enum": [
            "L1",
            "L2",
            "L3"
          ]
        },
        "confirmation_state": {
          "type": "string",
          "enum": [
            "confirmed",
            "unconfirmed"
          ]
        },
        "owner_only_read": {
          "type": "boolean"
        },
        "sole_viewer_user_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ]
        },
        "policy_version": {
          "type": "integer",
          "format": "int64",
          "minimum": 1
        }
      },
      "additionalProperties": false,
      "required": [
        "current_classification",
        "effective_classification",
        "confirmation_state",
        "owner_only_read",
        "sole_viewer_user_id",
        "policy_version"
      ]
    }
  }
};
