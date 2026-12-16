// Generated from haejwo-docs openapi.yaml v1.14.0 (commit 4d114182bc0a9efdaa72714c4b8ff7f97c95372c). Do not edit.
import type { Contract } from '../contract-types';
import type { OperationId } from './types';

export const contract: Contract<OperationId> = {
  "operations": {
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
    }
  }
};
