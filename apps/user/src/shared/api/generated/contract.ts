// Generated from haejwo-be openapi.yaml v1.23.0 (working tree SHA 0e7f4c724b1656b6b028672ac425396ed757893a7ff3d6b3ea1a26f9ae69b8cc). Do not edit.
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
    "updateMyNickname": {
      "method": "PUT",
      "path": "/me/nickname",
      "summary": "updateMyNickname",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/NicknameInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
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
    "searchReviewers": {
      "method": "GET",
      "path": "/reviewers/search",
      "summary": "searchReviewers",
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
        },
        {
          "name": "role",
          "in": "query",
          "schema": {
            "type": "string",
            "enum": [
              "reviewer",
              "followup_assignee"
            ],
            "default": "reviewer"
          }
        },
        {
          "name": "report_id",
          "in": "query",
          "schema": {
            "type": "string",
            "format": "uuid"
          }
        },
        {
          "name": "company_id",
          "in": "query",
          "schema": {
            "type": "string",
            "format": "uuid"
          }
        },
        {
          "name": "org_id",
          "in": "query",
          "schema": {
            "type": "string",
            "format": "uuid"
          }
        }
      ],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "type": "object",
        "required": [
          "items"
        ],
        "additionalProperties": false,
        "properties": {
          "items": {
            "type": "array",
            "maxItems": 10,
            "items": {
              "$ref": "#/components/schemas/ReviewerLookup"
            }
          }
        }
      },
      "uiErrorAction": "429는 Retry-After 이후 다시 시도하고, 503은 제한 저장소의 일시 장애로 구분해 안내한다."
    },
    "listMyTemplates": {
      "method": "GET",
      "path": "/templates/mine",
      "summary": "listMyTemplates",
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
        "$ref": "#/components/schemas/TemplateList"
      },
      "uiErrorAction": ""
    },
    "createMyTemplate": {
      "method": "POST",
      "path": "/templates/mine",
      "summary": "createMyTemplate",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/TemplateUpload"
      },
      "contentType": "multipart/form-data",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/PersonalTemplate"
      },
      "uiErrorAction": ""
    },
    "createMyTemplateVersion": {
      "method": "POST",
      "path": "/templates/mine/{template_id}/versions",
      "summary": "createMyTemplateVersion",
      "pathParams": [
        "template_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/TemplateUpload"
      },
      "contentType": "multipart/form-data",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/PersonalTemplate"
      },
      "uiErrorAction": ""
    },
    "setMyTemplateEnabled": {
      "method": "PATCH",
      "path": "/templates/mine/{template_id}",
      "summary": "setMyTemplateEnabled",
      "pathParams": [
        "template_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/TemplateEnabled"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/PersonalTemplate"
      },
      "uiErrorAction": ""
    },
    "createSupportTicket": {
      "method": "POST",
      "path": "/support/tickets",
      "summary": "createSupportTicket",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/SupportInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/SupportTicket"
      },
      "uiErrorAction": ""
    },
    "listSupportTickets": {
      "method": "GET",
      "path": "/support/tickets",
      "summary": "listSupportTickets",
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
    "getSupportTicket": {
      "method": "GET",
      "path": "/support/tickets/{ticket_id}",
      "summary": "getSupportTicket",
      "pathParams": [
        "ticket_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/SupportTicket"
      },
      "uiErrorAction": ""
    },
    "startGoogleLogin": {
      "method": "POST",
      "path": "/auth/google/start",
      "summary": "Google 로그인 시작",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/LoginStart"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/Redirect"
      },
      "uiErrorAction": "허용된 동의 범위와 이동 주소를 다시 확인한다."
    },
    "completeGoogleLogin": {
      "method": "GET",
      "path": "/auth/google/callback",
      "summary": "Google 로그인 완료",
      "pathParams": [],
      "queryParams": [
        {
          "name": "code",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string"
          },
          "description": "외부 인증 코드"
        },
        {
          "name": "state",
          "in": "query",
          "required": true,
          "schema": {
            "type": "string"
          },
          "description": "인증 요청 위조 방지 검증 값"
        },
        {
          "name": "error",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string"
          },
          "description": "외부 인증 실패 코드"
        }
      ],
      "body": {},
      "contentType": "",
      "responseType": "",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {},
      "uiErrorAction": "oauth=cancelled 리다이렉트에는 취소 안내를 표시하고 OAUTH_STATE_INVALID이면 새 인증 요청을 시작한다."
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
    "listIntegrations": {
      "method": "GET",
      "path": "/integrations",
      "summary": "외부 연동 목록 조회",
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
        "$ref": "#/components/schemas/IntegrationList"
      },
      "uiErrorAction": "연동 범위 목록을 다시 조회한다."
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
    "getSettings": {
      "method": "GET",
      "path": "/settings",
      "summary": "개인 설정 조회",
      "pathParams": [],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/Settings"
      },
      "uiErrorAction": "현재 설정을 다시 조회한다."
    },
    "updateSettings": {
      "method": "PATCH",
      "path": "/settings",
      "summary": "개인 설정 변경",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/SettingsPatch"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Settings"
      },
      "uiErrorAction": "최신 설정을 읽고 사용자 변경을 다시 비교한다."
    },
    "saveGuideProgress": {
      "method": "PUT",
      "path": "/settings/guide-progress",
      "summary": "가이드 진행 저장",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/GuideProgress"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/GuideProgress"
      },
      "uiErrorAction": "현재 가이드 위치를 조회하고 진행만 다시 저장한다."
    },
    "listAbsences": {
      "method": "GET",
      "path": "/settings/absences",
      "summary": "부재 기간 목록 조회",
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
        "$ref": "#/components/schemas/AbsenceList"
      },
      "uiErrorAction": "부재 기간 목록을 갱신한다."
    },
    "createAbsence": {
      "method": "POST",
      "path": "/settings/absences",
      "summary": "부재 기간 등록",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/AbsenceInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Absence"
      },
      "uiErrorAction": "유효한 시간대와 시작·종료 시각을 확인한다."
    },
    "updateAbsence": {
      "method": "PATCH",
      "path": "/settings/absences/{absence_id}",
      "summary": "부재 기간 변경",
      "pathParams": [
        "absence_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/AbsenceInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Absence"
      },
      "uiErrorAction": "최신 부재 기간과 변경 구간을 확인한다."
    },
    "removeAbsence": {
      "method": "DELETE",
      "path": "/settings/absences/{absence_id}",
      "summary": "부재 기간 삭제",
      "pathParams": [
        "absence_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Empty"
      },
      "uiErrorAction": "현재 부재 목록을 갱신한다."
    },
    "listSources": {
      "method": "GET",
      "path": "/sources",
      "summary": "입력·저장 위치 조회",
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
        "$ref": "#/components/schemas/SourceList"
      },
      "uiErrorAction": "등록된 자료·저장 위치를 갱신한다."
    },
    "registerSource": {
      "method": "POST",
      "path": "/sources",
      "summary": "입력·저장 위치 등록",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/SourceInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Source"
      },
      "uiErrorAction": "허용 폴더·실제 권한과 재동의 필요 여부를 안내한다."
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
    "listChannels": {
      "method": "GET",
      "path": "/channels",
      "summary": "알림 목적지 조회",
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
        "$ref": "#/components/schemas/ChannelList"
      },
      "uiErrorAction": "허용된 채널 목록을 갱신한다."
    },
    "connectChannel": {
      "method": "POST",
      "path": "/channels",
      "summary": "알림 목적지 연결",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/ChannelInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Channel"
      },
      "uiErrorAction": "실제 목적지·인증을 확인하고 검증되지 않은 채널을 활성화하지 않는다."
    },
    "disconnectChannel": {
      "method": "DELETE",
      "path": "/channels/{channel_id}",
      "summary": "알림 목적지 해제",
      "pathParams": [
        "channel_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Empty"
      },
      "uiErrorAction": "연결 상태를 확인하고 남은 예약을 다시 조회한다."
    },
    "getTemplate": {
      "method": "GET",
      "path": "/templates/{template_id}",
      "summary": "보고서 양식 조회",
      "pathParams": [
        "template_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/Template"
      },
      "uiErrorAction": "허용된 양식 목록과 선택을 확인한다."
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
    "listWorkflows": {
      "method": "GET",
      "path": "/workflows",
      "summary": "업무 전체 이력 조회",
      "pathParams": [],
      "queryParams": [
        {
          "name": "projection",
          "in": "query",
          "description": "업무 이력에 필요한 열람 가능 보고서의 요약을 포함합니다.",
          "schema": {
            "type": "string",
            "enum": [
              "history"
            ]
          }
        },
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
        "$ref": "#/components/schemas/WorkflowList"
      },
      "uiErrorAction": "허용 업무 이력 및 커서를 갱신한다."
    },
    "startWorkflow": {
      "method": "POST",
      "path": "/workflows",
      "summary": "즉시 작성 업무 시작",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/StartInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/StartResult"
      },
      "uiErrorAction": "활성 업무·앞선 대기 업무를 안내한다. 자동 대기 등록하지 않는다."
    },
    "getWorkflow": {
      "method": "GET",
      "path": "/workflows/{workflow_id}",
      "summary": "업무 상세 조회",
      "pathParams": [
        "workflow_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/Workflow"
      },
      "uiErrorAction": "권한 유효 업무를 다시 조회한다."
    },
    "listRuns": {
      "method": "GET",
      "path": "/workflows/{workflow_id}/runs",
      "summary": "업무별 작성 실행 이력 조회",
      "pathParams": [
        "workflow_id"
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
        "$ref": "#/components/schemas/RunList"
      },
      "uiErrorAction": "유효 작성 실행 목록을 갱신한다."
    },
    "getRun": {
      "method": "GET",
      "path": "/runs/{run_id}",
      "summary": "작성 실행 상태 조회",
      "pathParams": [
        "run_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/Run"
      },
      "uiErrorAction": "현재 단계·오류·슬롯을 갱신한다."
    },
    "resumeCompanyRun": {
      "method": "POST",
      "path": "/runs/{run_id}/resume",
      "summary": "회사 업무 명시 재개",
      "pathParams": [
        "run_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/ResumeRunInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Run"
      },
      "uiErrorAction": "회사 소속·담당자·상태 버전을 확인하고, 슬롯 대기 중에는 기존 대기 순서를 따른다."
    },
    "endRun": {
      "method": "POST",
      "path": "/runs/{run_id}/end",
      "summary": "미승인 작성 실행 종료",
      "pathParams": [
        "run_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/Empty"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Run"
      },
      "uiErrorAction": "현재 미승인 실행만 종료할 수 있는지 확인한다."
    },
    "listRunJobs": {
      "method": "GET",
      "path": "/runs/{run_id}/jobs",
      "summary": "작성 실행의 서버 작업 조회",
      "pathParams": [
        "run_id"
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
        "$ref": "#/components/schemas/JobList"
      },
      "uiErrorAction": "단계별 Job 상태를 갱신한다."
    },
    "getJob": {
      "method": "GET",
      "path": "/jobs/{job_id}",
      "summary": "서버 작업 상태 조회",
      "pathParams": [
        "job_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/Job"
      },
      "uiErrorAction": "Job의 저장된 오류·결과 확인 수준을 표시한다."
    },
    "retryJob": {
      "method": "POST",
      "path": "/jobs/{job_id}/retry",
      "summary": "실패 작업 재시도",
      "pathParams": [
        "job_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/RetryInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Job"
      },
      "uiErrorAction": "실패 단계와 재실행 가능 근거를 확인한다. 불명확이면 결과 대조 화면으로 이동한다."
    },
    "listSchedules": {
      "method": "GET",
      "path": "/schedules",
      "summary": "정기 보고 일정 조회",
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
        "$ref": "#/components/schemas/ScheduleList"
      },
      "uiErrorAction": "일정 목록을 갱신한다."
    },
    "createSchedule": {
      "method": "POST",
      "path": "/schedules",
      "summary": "정기 보고 일정 등록",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/ScheduleInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Schedule"
      },
      "uiErrorAction": "현지 시간대와 예약 규칙을 확인한다."
    },
    "updateSchedule": {
      "method": "PATCH",
      "path": "/schedules/{schedule_id}",
      "summary": "정기 보고 일정 변경",
      "pathParams": [
        "schedule_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/SchedulePatch"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Schedule"
      },
      "uiErrorAction": "최신 일정 버전과 변경 범위를 비교한다."
    },
    "listOccurrences": {
      "method": "GET",
      "path": "/schedules/{schedule_id}/occurrences",
      "summary": "예약 실행 회차 조회",
      "pathParams": [
        "schedule_id"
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
        "$ref": "#/components/schemas/OccurrenceList"
      },
      "uiErrorAction": "예정·대기·시작 상태를 다시 조회한다."
    },
    "cancelOccurrence": {
      "method": "POST",
      "path": "/occurrences/{occurrence_id}/cancel",
      "summary": "미실행 회차 취소",
      "pathParams": [
        "occurrence_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/Empty"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Occurrence"
      },
      "uiErrorAction": "이미 시작된 회차는 취소하지 않고 현재 실행 상태를 안내한다."
    },
    "reserveUpload": {
      "method": "POST",
      "path": "/uploads",
      "summary": "파일 업로드 용량 예약",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/UploadInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Upload"
      },
      "uiErrorAction": "용량·선택 대상·지원 형식 및 유효 예약을 확인한다."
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
    "releaseUpload": {
      "method": "DELETE",
      "path": "/uploads/{upload_id}",
      "summary": "미사용 업로드 예약 해제",
      "pathParams": [
        "upload_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Empty"
      },
      "uiErrorAction": "이미 소비된 예약인지 확인하고 성공 참조를 삭제하지 않는다."
    },
    "listInputs": {
      "method": "GET",
      "path": "/runs/{run_id}/inputs",
      "summary": "선택 입력 자료 상태 조회",
      "pathParams": [
        "run_id"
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
        "$ref": "#/components/schemas/InputList"
      },
      "uiErrorAction": "실패 대상과 저장된 오류를 표시한다."
    },
    "selectInput": {
      "method": "POST",
      "path": "/runs/{run_id}/inputs",
      "summary": "실제 입력 대상 등록",
      "pathParams": [
        "run_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/InputSelection"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/InputItem"
      },
      "uiErrorAction": "자료의 선택 범위·출처·허용 접근을 확인한다."
    },
    "replaceInputRoleSelection": {
      "method": "PATCH",
      "path": "/runs/{run_id}/inputs/role-selection",
      "summary": "기존 입력의 역할 선택 교체",
      "pathParams": [
        "run_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/InputRoleSelection"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/InputRoleSelectionResult"
      },
      "uiErrorAction": "최신 입력·역할 선택과 현재 자료 권한을 다시 확인한다."
    },
    "attachInputUpload": {
      "method": "POST",
      "path": "/inputs/{input_id}/upload",
      "summary": "업로드 파일을 입력에 연결",
      "pathParams": [
        "input_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/UploadLink"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/InputItem"
      },
      "uiErrorAction": "유효 staged 예약과 실제 해시를 확인한다."
    },
    "resolveInput": {
      "method": "POST",
      "path": "/inputs/{input_id}/actions",
      "summary": "입력 재확보 또는 제외",
      "pathParams": [
        "input_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/InputAction"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/InputItem"
      },
      "uiErrorAction": "실패 자료 재확보 또는 명시 제외. 생성 성공 후 범위 변경 불가."
    },
    "completeInputSelection": {
      "method": "POST",
      "path": "/runs/{run_id}/input-selection/complete",
      "summary": "입력 선택 종료",
      "pathParams": [
        "run_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/SelectionClosed"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Run"
      },
      "uiErrorAction": "선택 종료·각 입력 역할의 준비/누락·전사 상태를 구분해 표시한다."
    },
    "listDocuments": {
      "method": "GET",
      "path": "/documents",
      "summary": "원본 문서 검색·조회",
      "pathParams": [],
      "queryParams": [
        {
          "name": "q",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string"
          },
          "description": "검색어"
        },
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
        "$ref": "#/components/schemas/DocumentList"
      },
      "uiErrorAction": "허용 원본 검색 결과를 갱신한다."
    },
    "setTracking": {
      "method": "PATCH",
      "path": "/documents/{document_id}/tracking",
      "summary": "중요 원본 변경 추적 설정",
      "pathParams": [
        "document_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/TrackInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Document"
      },
      "uiErrorAction": "원본 추적 설정과 원본 접근 상태를 확인한다."
    },
    "listDocumentVersions": {
      "method": "GET",
      "path": "/documents/{document_id}/versions",
      "summary": "원본 버전 목록 조회",
      "pathParams": [
        "document_id"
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
        "$ref": "#/components/schemas/DocumentVersionList"
      },
      "uiErrorAction": "유효 원본 버전과 권한을 다시 조회한다."
    },
    "diffDocument": {
      "method": "GET",
      "path": "/documents/{document_id}/diff",
      "summary": "원본 버전 비교",
      "pathParams": [
        "document_id"
      ],
      "queryParams": [
        {
          "name": "left_id",
          "in": "query",
          "required": true,
          "schema": {
            "type": "string",
            "format": "uuid"
          },
          "description": "비교 기준 버전 식별자"
        },
        {
          "name": "right_id",
          "in": "query",
          "required": true,
          "schema": {
            "type": "string",
            "format": "uuid"
          },
          "description": "비교 대상 버전 식별자"
        }
      ],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/VersionDiff"
      },
      "uiErrorAction": "유효한 두 버전으로 비교 대상을 다시 선택한다."
    },
    "restoreDocument": {
      "method": "POST",
      "path": "/documents/{document_id}/restore",
      "summary": "과거 원본 내부 복원",
      "pathParams": [
        "document_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/RestoreInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/DocumentVersion"
      },
      "uiErrorAction": "허용 원본 버전 및 저장 한도를 확인한다."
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
    "heartbeatDevice": {
      "method": "POST",
      "path": "/devices/heartbeat",
      "summary": "등록 기기 활성 신호",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/DeviceInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/Device"
      },
      "uiErrorAction": "현재 계정 기기 연결을 갱신한다."
    },
    "listPcCommands": {
      "method": "GET",
      "path": "/devices/{device_id}/commands",
      "summary": "PC 파일 요청 조회",
      "pathParams": [
        "device_id"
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
        "$ref": "#/components/schemas/PcCommandList"
      },
      "uiErrorAction": "현재 기기의 실행 가능한 명령을 다시 조회한다."
    },
    "claimPcCommand": {
      "method": "POST",
      "path": "/pc-commands/{command_id}/claim",
      "summary": "PC 파일 조작 실행권 확보",
      "pathParams": [
        "command_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/PcClaim"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/PcClaimResult"
      },
      "uiErrorAction": "기기 연결·실제 권한을 확인하고 같은 명령을 중복 조작하지 않는다."
    },
    "submitPcResult": {
      "method": "POST",
      "path": "/pc-commands/{command_id}/result",
      "summary": "PC 파일 조작 결과 제출",
      "pathParams": [
        "command_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/PcResult"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/PcCommand"
      },
      "uiErrorAction": "실행권과 실제 처리 결과를 대조한다. 오래된 실행권 결과는 적용하지 않는다."
    },
    "startRecording": {
      "method": "POST",
      "path": "/runs/{run_id}/recordings",
      "summary": "녹음 시작 등록",
      "pathParams": [
        "run_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/RecordingInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Recording"
      },
      "uiErrorAction": "지원·마이크 권한·저장량·현재 녹음 상태를 검사한다."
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
    "getRecording": {
      "method": "GET",
      "path": "/recordings/{recording_id}",
      "summary": "녹음 수신 상태 조회",
      "pathParams": [
        "recording_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/Recording"
      },
      "uiErrorAction": "서버 저장 조각과 누락 구간을 확인한다."
    },
    "finishRecording": {
      "method": "POST",
      "path": "/recordings/{recording_id}/finish",
      "summary": "녹음 종료 및 전사 등록",
      "pathParams": [
        "recording_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/FinishRecording"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Recording"
      },
      "uiErrorAction": "저장된 유효 구간과 전사 Job 상태를 확인한다."
    },
    "interruptRecording": {
      "method": "POST",
      "path": "/recordings/{recording_id}/interrupt",
      "summary": "녹음 중단 기록",
      "pathParams": [
        "recording_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/Empty"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Recording"
      },
      "uiErrorAction": "기존 녹음의 상태와 저장 구간을 확인한다."
    },
    "getTranscript": {
      "method": "GET",
      "path": "/transcripts/{transcript_id}",
      "summary": "읽기 전용 전사 조회",
      "pathParams": [
        "transcript_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/Transcript"
      },
      "uiErrorAction": "읽기 전용 전사 및 발화 시간 구간을 표시한다."
    },
    "getReport": {
      "method": "GET",
      "path": "/reports/{report_id}",
      "summary": "보고서 정보 조회",
      "pathParams": [
        "report_id"
      ],
      "queryParams": [
        {
          "name": "audience",
          "in": "query",
          "required": false,
          "description": "현재 보고서의 전달 대상 중 표시 가능한 닉네임을 함께 조회합니다.",
          "schema": {
            "type": "string",
            "enum": [
              "nicknames"
            ]
          }
        }
      ],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/Report"
      },
      "uiErrorAction": "최신본 없음과 접근 불가를 구분한다."
    },
    "listReportRevisions": {
      "method": "GET",
      "path": "/reports/{report_id}/revisions",
      "summary": "보고서 정식 버전 목록",
      "pathParams": [
        "report_id"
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
        "$ref": "#/components/schemas/RevisionList"
      },
      "uiErrorAction": "유효 버전 이력을 갱신한다."
    },
    "getRevision": {
      "method": "GET",
      "path": "/report-revisions/{revision_id}",
      "summary": "정식 보고서 버전 조회",
      "pathParams": [
        "revision_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/Revision"
      },
      "uiErrorAction": "허용 버전과 근거 참조를 다시 조회한다."
    },
    "diffReport": {
      "method": "GET",
      "path": "/reports/{report_id}/diff",
      "summary": "보고서 버전 비교",
      "pathParams": [
        "report_id"
      ],
      "queryParams": [
        {
          "name": "left_id",
          "in": "query",
          "required": true,
          "schema": {
            "type": "string",
            "format": "uuid"
          },
          "description": "비교 기준 버전 식별자"
        },
        {
          "name": "right_id",
          "in": "query",
          "required": true,
          "schema": {
            "type": "string",
            "format": "uuid"
          },
          "description": "비교 대상 버전 식별자"
        }
      ],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/VersionDiff"
      },
      "uiErrorAction": "유효한 두 버전으로 비교 대상을 다시 선택한다."
    },
    "restoreReport": {
      "method": "POST",
      "path": "/reports/{report_id}/restore",
      "summary": "보고서 내부 복원",
      "pathParams": [
        "report_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/RestoreInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Revision"
      },
      "uiErrorAction": "슬롯 및 예상 버전 확인 후 새 버전을 복원한다."
    },
    "startEdit": {
      "method": "POST",
      "path": "/reports/{report_id}/edits",
      "summary": "보고서 편집 시작",
      "pathParams": [
        "report_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/EditStart"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/EditSession"
      },
      "uiErrorAction": "최신 정식 버전·승인 선행 선택 상태를 확인한다."
    },
    "getEdit": {
      "method": "GET",
      "path": "/edits/{edit_id}",
      "summary": "편집 상태·임시 내용 조회",
      "pathParams": [
        "edit_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/EditSession"
      },
      "uiErrorAction": "편집 상태·미확정 변경 및 작성자 선택을 갱신한다."
    },
    "saveDraft": {
      "method": "PUT",
      "path": "/edits/{edit_id}/draft",
      "summary": "편집 임시 저장",
      "pathParams": [
        "edit_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/DraftInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/EditSession"
      },
      "uiErrorAction": "임시 저장 충돌 비교 또는 승인 선행 선택으로 이동한다."
    },
    "heartbeatEdit": {
      "method": "POST",
      "path": "/edits/{edit_id}/heartbeat",
      "summary": "편집 중 신호 갱신",
      "pathParams": [
        "edit_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/EditHeartbeat"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/EditSession"
      },
      "uiErrorAction": "편집 신호와 최신 상태를 갱신하고 종료된 편집을 되살리지 않는다."
    },
    "commitEdit": {
      "method": "POST",
      "path": "/edits/{edit_id}/commit",
      "summary": "편집 내용 정식 확정",
      "pathParams": [
        "edit_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/DraftCommit"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Revision"
      },
      "uiErrorAction": "최신 임시 변경과 예상 버전을 확인해 확정한다."
    },
    "chooseAfterApproval": {
      "method": "POST",
      "path": "/edits/{edit_id}/choice",
      "summary": "승인 선행 후 작성자 선택",
      "pathParams": [
        "edit_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/EditChoice"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/EditSession"
      },
      "uiErrorAction": "계속·중단 선택과 슬롯 대기 결과를 조회한다."
    },
    "cancelEdit": {
      "method": "POST",
      "path": "/edits/{edit_id}/cancel",
      "summary": "임시 편집 취소",
      "pathParams": [
        "edit_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/DraftCommit"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/EditSession"
      },
      "uiErrorAction": "취소 대상 수정만 종료하고 기존 승인본을 유지한다."
    },
    "listChecks": {
      "method": "GET",
      "path": "/report-revisions/{revision_id}/checks",
      "summary": "AI 검수 결과 조회",
      "pathParams": [
        "revision_id"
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
        },
        {
          "name": "edit_session_id",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string",
            "format": "uuid"
          }
        },
        {
          "name": "draft_version",
          "in": "query",
          "required": false,
          "schema": {
            "type": "integer",
            "minimum": 0
          }
        }
      ],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/CheckList"
      },
      "uiErrorAction": "최초 검수와 재검수 상태·오류를 조회한다."
    },
    "requestRecheck": {
      "method": "POST",
      "path": "/reports/{report_id}/rechecks",
      "summary": "필요 항목 AI 재검수",
      "pathParams": [
        "report_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/CheckInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/JobRef"
      },
      "uiErrorAction": "실패 검수 또는 필요한 항목만 확인한다. 생성 반복 금지."
    },
    "prepareOutputs": {
      "method": "POST",
      "path": "/report-revisions/{revision_id}/outputs",
      "summary": "승인용 출력물 준비",
      "pathParams": [
        "revision_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/OutputRequest"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/JobRef"
      },
      "uiErrorAction": "현재 버전과 공개 대상·실제 첨부를 확인한다."
    },
    "listOutputs": {
      "method": "GET",
      "path": "/report-revisions/{revision_id}/outputs",
      "summary": "대상별 출력물 조회",
      "pathParams": [
        "revision_id"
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
        "$ref": "#/components/schemas/OutputList"
      },
      "uiErrorAction": "현재 버전에 유효한 출력만 조회한다."
    },
    "setReviewer": {
      "method": "PUT",
      "path": "/reports/{report_id}/reviewer",
      "summary": "독립 보고서 검토자 배정",
      "pathParams": [
        "report_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/ReviewerInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/ReviewerAssignment"
      },
      "uiErrorAction": "독립 가입 검토자와 배정 상태를 확인한다."
    },
    "requestReview": {
      "method": "POST",
      "path": "/reports/{report_id}/review-requests",
      "summary": "고정 출력물 검토 요청",
      "pathParams": [
        "report_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/ReviewCreate"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/ReviewSummary"
      },
      "uiErrorAction": "최신 버전·실제 고정 출력·확정 필수값을 확인한다."
    },
    "listReviewRequests": {
      "method": "GET",
      "path": "/review-requests",
      "summary": "검토 요청 목록 조회",
      "pathParams": [],
      "queryParams": [
        {
          "name": "scope",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string",
            "enum": [
              "assigned",
              "owned"
            ]
          },
          "description": "이 기록이 적용되는 권한·자료·팀 범위"
        },
        {
          "name": "status",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string"
          },
          "description": "해당 관리 대상의 처리 상태"
        },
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
        "$ref": "#/components/schemas/ReviewList"
      },
      "uiErrorAction": "배정 범위·상태 필터로 검토 목록을 갱신한다."
    },
    "getReview": {
      "method": "GET",
      "path": "/review-requests/{review_id}",
      "summary": "검토 상세·판정 이력 조회",
      "pathParams": [
        "review_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/ReviewDetail"
      },
      "uiErrorAction": "현재 검토 결정 및 고정 출력 상태를 다시 조회한다."
    },
    "acknowledgeSensitiveWarnings": {
      "method": "POST",
      "path": "/review-requests/{review_id}/sensitive-warning-acknowledgements",
      "summary": "현재 Revision의 민감 WARN 확인",
      "pathParams": [
        "review_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/SensitiveWarningAcknowledgementInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/SensitiveWarningAcknowledgement"
      },
      "uiErrorAction": "Revision·경고 집합 충돌은 검토 상세를 다시 조회하고 검사 장애는 확인·전달을 보류한다."
    },
    "approveReport": {
      "method": "POST",
      "path": "/review-requests/{review_id}/approve",
      "summary": "보고서 승인",
      "pathParams": [
        "review_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/ReviewApprove"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Approval"
      },
      "uiErrorAction": "미확정 변경은 작성자의 확정/취소 대기, 버전·출력 불일치는 최신 조회로 해결한다."
    },
    "rejectReport": {
      "method": "POST",
      "path": "/review-requests/{review_id}/reject",
      "summary": "보고서 반려",
      "pathParams": [
        "review_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/ReviewReject"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/ReviewSummary"
      },
      "uiErrorAction": "실제 반려 항목·사유와 최신 검토 상태를 확인한다."
    },
    "listApprovals": {
      "method": "GET",
      "path": "/reports/{report_id}/approvals",
      "summary": "승인 이력 조회",
      "pathParams": [
        "report_id"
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
        "$ref": "#/components/schemas/ApprovalList"
      },
      "uiErrorAction": "현재 접근 가능한 승인 이력을 조회한다."
    },
    "getDelivery": {
      "method": "GET",
      "path": "/approvals/{approval_id}/delivery",
      "summary": "승인본 전달·저장 결과 조회",
      "pathParams": [
        "approval_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/DeliverySummary"
      },
      "uiErrorAction": "접수 성공·실패·불명확과 저장 상태를 독립 표시한다."
    },
    "reconcileUnknown": {
      "method": "POST",
      "path": "/jobs/{job_id}/reconcile",
      "summary": "불명확한 외부 결과 대조",
      "pathParams": [
        "job_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/UnknownResolution"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Job"
      },
      "uiErrorAction": "대조 근거와 최신 결과만 표시하며 근거 없이 재발송하지 않는다."
    },
    "listReceivedReports": {
      "method": "GET",
      "path": "/received-reports",
      "summary": "수신 보고서 목록 조회",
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
        "$ref": "#/components/schemas/ReceivedList"
      },
      "uiErrorAction": "가입 당시 접수된 전달본만 갱신한다."
    },
    "getReceivedReport": {
      "method": "GET",
      "path": "/received-reports/{recipient_id}",
      "summary": "수신 보고서 열람",
      "pathParams": [
        "recipient_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/ReceivedReport"
      },
      "uiErrorAction": "유효 승인 보고서와 허용 첨부를 별도 확인한다."
    },
    "recordReceiptView": {
      "method": "POST",
      "path": "/received-reports/{recipient_id}/view",
      "summary": "서비스 열람 기록",
      "pathParams": [
        "recipient_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/Empty"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Receipt"
      },
      "uiErrorAction": "서비스 열람 기록과 명시 확인을 구분한다."
    },
    "confirmReceipt": {
      "method": "POST",
      "path": "/received-reports/{recipient_id}/confirm",
      "summary": "전달 건 수신 확인",
      "pathParams": [
        "recipient_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/Empty"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Receipt"
      },
      "uiErrorAction": "본인에게 전달된 접수 건과 명시 확인 상태를 조회한다."
    },
    "listEvidence": {
      "method": "GET",
      "path": "/evidence-tasks",
      "summary": "배정 증빙 목록 조회",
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
        "$ref": "#/components/schemas/EvidenceList"
      },
      "uiErrorAction": "본인 담당 증빙·판정 목록을 갱신한다."
    },
    "getEvidence": {
      "method": "GET",
      "path": "/evidence-tasks/{task_id}",
      "summary": "증빙 조건·상태 조회",
      "pathParams": [
        "task_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/EvidenceTask"
      },
      "uiErrorAction": "현재 승인 버전의 증빙 상태와 조건을 조회한다."
    },
    "listEvidenceSubmissions": {
      "method": "GET",
      "path": "/evidence-tasks/{task_id}/submissions",
      "summary": "증빙 제출 기록 조회",
      "pathParams": [
        "task_id"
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
        "$ref": "#/components/schemas/EvidenceSubmissionList"
      },
      "uiErrorAction": "권한 있는 제출 기록을 갱신한다."
    },
    "submitEvidence": {
      "method": "POST",
      "path": "/evidence-tasks/{task_id}/submissions",
      "summary": "링크·설명·값 증빙 제출",
      "pathParams": [
        "task_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/EvidenceSubmit"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/EvidenceSubmission"
      },
      "uiErrorAction": "해당 증빙의 지정 값·링크·설명을 검증하고 상태를 표시한다."
    },
    "judgeEvidence": {
      "method": "POST",
      "path": "/evidence-tasks/{task_id}/decisions",
      "summary": "독립 증빙 판정",
      "pathParams": [
        "task_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/EvidenceJudge"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/EvidenceDecision"
      },
      "uiErrorAction": "독립 판정자와 판정 근거 및 현재 상태를 확인한다."
    },
    "listRequests": {
      "method": "GET",
      "path": "/requests",
      "summary": "사용자 요청 목록 조회",
      "pathParams": [],
      "queryParams": [
        {
          "name": "status",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string"
          },
          "description": "해당 관리 대상의 처리 상태"
        },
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
        "$ref": "#/components/schemas/RequestList"
      },
      "uiErrorAction": "본인 요청과 완료 상태를 갱신한다."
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
    "listConfirmations": {
      "method": "GET",
      "path": "/confirmations",
      "summary": "본인 확인 기록 조회",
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
        "$ref": "#/components/schemas/ConfirmationList"
      },
      "uiErrorAction": "본인의 확인·제외 기록을 다시 조회한다."
    },
    "requestCorrection": {
      "method": "POST",
      "path": "/confirmations/{confirmation_id}/correction-requests",
      "summary": "확인 기록 정정 요청",
      "pathParams": [
        "confirmation_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/CorrectionInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/CorrectionRequest"
      },
      "uiErrorAction": "정정 대상 기록과 제출 상태를 확인한다."
    },
    "adminLookupMember": {
      "method": "POST",
      "path": "/admin/organizations/{org_id}/members/lookup",
      "summary": "팀 관리자의 정확한 이메일 가입자 조회",
      "pathParams": [
        "org_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/TeamMemberLookupInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/TeamMemberLookupResult"
      },
      "uiErrorAction": "429는 Retry-After 이후 다시 시도하고, 503은 제한 저장소의 일시 장애로 구분해 안내한다."
    },
    "adminAddTeamMember": {
      "method": "PUT",
      "path": "/admin/organizations/{org_id}/members/{user_id}",
      "summary": "팀 관리자의 일반 멤버 등록",
      "pathParams": [
        "org_id",
        "user_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/TeamMemberAddInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/TeamMemberLookupResult"
      },
      "uiErrorAction": ""
    },
    "adminListTeamMembers": {
      "method": "GET",
      "path": "/admin/organizations/{org_id}/members",
      "summary": "팀 관리 대상 구성원 조회",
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
        "$ref": "#/components/schemas/AdminTeamMemberList"
      },
      "uiErrorAction": "현재 관리 권한과 팀 구성원을 다시 확인한다."
    },
    "adminListTeamAbsences": {
      "method": "GET",
      "path": "/admin/organizations/{org_id}/users/{user_id}/absences",
      "summary": "팀 구성원 부재 기간 조회",
      "pathParams": [
        "org_id",
        "user_id"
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
        "$ref": "#/components/schemas/AbsenceList"
      },
      "uiErrorAction": "팀 소속과 부재 기간을 다시 확인한다."
    },
    "adminConfirmations": {
      "method": "GET",
      "path": "/admin/organizations/{org_id}/confirmations",
      "summary": "조직 확인 현황 조회",
      "pathParams": [
        "org_id"
      ],
      "queryParams": [
        {
          "name": "classification",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string"
          },
          "description": "요청별 사용자 확인 및 평가 제외 분류"
        },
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
        "$ref": "#/components/schemas/ConfirmationList"
      },
      "uiErrorAction": "배정 조직의 확인 기록만 다시 조회한다."
    },
    "adminExclude": {
      "method": "POST",
      "path": "/admin/organizations/{org_id}/alert-exclusions",
      "summary": "사용자 전체 알림 제외 설정",
      "pathParams": [
        "org_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/AdminExclude"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Empty"
      },
      "uiErrorAction": "배정 조직·대상 사용자 및 현재 제외 상태를 확인한다."
    },
    "adminCorrectAbsence": {
      "method": "PATCH",
      "path": "/admin/organizations/{org_id}/users/{user_id}/absences/{absence_id}",
      "summary": "조직 사용자 부재 정정",
      "pathParams": [
        "org_id",
        "user_id",
        "absence_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/AbsenceInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Absence"
      },
      "uiErrorAction": "정정 대상 구간·배정 조직을 확인한다."
    },
    "adminCorrectConfirmation": {
      "method": "POST",
      "path": "/admin/organizations/{org_id}/confirmations/{confirmation_id}/decisions",
      "summary": "관리자 확인 기록 정정",
      "pathParams": [
        "org_id",
        "confirmation_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/CorrectionDecision"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Confirmation"
      },
      "uiErrorAction": "실제 기록의 정정 사유와 현재 상태를 확인한다."
    },
    "listDictionaries": {
      "method": "GET",
      "path": "/admin/organizations/{org_id}/dictionaries",
      "summary": "팀 단어집 목록 조회",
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
        "$ref": "#/components/schemas/DictionaryList"
      },
      "uiErrorAction": "팀별 단어집 목록을 갱신한다."
    },
    "createDictionary": {
      "method": "POST",
      "path": "/admin/organizations/{org_id}/dictionaries",
      "summary": "팀 단어집 등록",
      "pathParams": [
        "org_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/DictionaryInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Dictionary"
      },
      "uiErrorAction": "버전 및 유효한 용어 정의를 검사한다."
    },
    "updateDictionary": {
      "method": "PUT",
      "path": "/admin/organizations/{org_id}/dictionaries/{dictionary_id}",
      "summary": "팀 단어집 변경",
      "pathParams": [
        "org_id",
        "dictionary_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/DictionaryInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Dictionary"
      },
      "uiErrorAction": "최신 단어집 버전을 조회하고 변경을 비교한다."
    },
    "prepareBackup": {
      "method": "POST",
      "path": "/report-revisions/{revision_id}/backups",
      "summary": "복구용 백업 준비",
      "pathParams": [
        "revision_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/Empty"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/JobRef"
      },
      "uiErrorAction": "유효한 정식 버전과 준비 작업 상태를 확인한다."
    },
    "listBackups": {
      "method": "GET",
      "path": "/report-revisions/{revision_id}/backups",
      "summary": "복구용 백업 목록 조회",
      "pathParams": [
        "revision_id"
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
        "$ref": "#/components/schemas/BackupList"
      },
      "uiErrorAction": "유효 백업 패키지 목록을 갱신한다."
    },
    "getBackup": {
      "method": "GET",
      "path": "/backups/{backup_id}",
      "summary": "복구용 백업 상세 조회",
      "pathParams": [
        "backup_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/BackupPackage"
      },
      "uiErrorAction": "필요 구성과 각 파일의 접근 가능 여부를 확인한다."
    },
    "importBackup": {
      "method": "POST",
      "path": "/backups/imports",
      "summary": "외부 백업 재등록",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/BackupImport"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/BackupImportResult"
      },
      "uiErrorAction": "서명·해시·권한·충돌을 확인하고 명시 선택을 받는다."
    },
    "checkBackup": {
      "method": "POST",
      "path": "/backup-checks",
      "summary": "외부 백업 확인 작업 등록",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/BackupCheckInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/JobRef"
      },
      "uiErrorAction": "대상 외부 위치·권한과 검사 작업 상태를 확인한다."
    },
    "listBackupChecks": {
      "method": "GET",
      "path": "/report-revisions/{revision_id}/backup-checks",
      "summary": "외부 백업 확인 결과 조회",
      "pathParams": [
        "revision_id"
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
        "$ref": "#/components/schemas/BackupCheckList"
      },
      "uiErrorAction": "PDF 보존과 복구 가능 상태를 분리해 조회한다."
    },
    "acknowledgeDeletion": {
      "method": "POST",
      "path": "/requests/{request_id}/acknowledge-deletion",
      "summary": "예정 삭제 확인",
      "pathParams": [
        "request_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/Empty"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Request"
      },
      "uiErrorAction": "해당 버전 예정 삭제 요청인지 확인한다. 즉시 삭제하지 않는다."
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
    "confirmDeletion": {
      "method": "POST",
      "path": "/deletions/{deletion_id}/confirm",
      "summary": "삭제 최종 확인",
      "pathParams": [
        "deletion_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/DeleteConfirm"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Deletion"
      },
      "uiErrorAction": "최신 영향 digest를 재조회해 사용자의 확인을 받는다."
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
    "exportTeamBackup": {
      "method": "POST",
      "path": "/deletions/{deletion_id}/teams/{org_id}/backup",
      "summary": "팀 백업 다운로드",
      "pathParams": [
        "deletion_id",
        "org_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/TeamBackupExport"
      },
      "contentType": "application/json",
      "responseType": "application/zip",
      "csrf": true,
      "idempotency": false,
      "responseSchema": {
        "type": "string",
        "format": "binary"
      },
      "uiErrorAction": "백업을 건너뛰거나 실패를 확인하고 탈퇴를 계속한다."
    },
    "getSync": {
      "method": "GET",
      "path": "/sync",
      "summary": "서버 최신 상태 동기화",
      "pathParams": [],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/SyncState"
      },
      "uiErrorAction": "서버 기준 상태와 시각을 재조회한다."
    },
    "streamEvents": {
      "method": "GET",
      "path": "/events",
      "summary": "서버 상태 변경 이벤트 수신",
      "pathParams": [],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "text/event-stream",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "type": "string"
      },
      "uiErrorAction": "EventSource를 닫고 인증된 GET /sync로 동기화한다. /sync 401이면 로그아웃 후 재연결을 중단하고, 인증이 유효하면 제한된 backoff+jitter로 제어한다."
    },
    "getHealth": {
      "method": "GET",
      "path": "/health",
      "summary": "서비스 최소 상태 확인",
      "pathParams": [],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/Health"
      },
      "uiErrorAction": "공개 최소 상태만 표시하고 내부 정보를 노출하지 않는다."
    },
    "reportInputFailure": {
      "method": "POST",
      "path": "/inputs/{input_id}/failure",
      "summary": "실제 입력 실패 기록",
      "pathParams": [
        "input_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/InputFailure"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/InputItem"
      },
      "uiErrorAction": "실제로 선택한 자료와 오류 발생 조건을 확인한다."
    },
    "startChannelConnection": {
      "method": "POST",
      "path": "/integrations/channel/start",
      "summary": "외부 알림 채널 인증 시작",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/ChannelConnectionInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/ChannelConnection"
      },
      "uiErrorAction": "지원되는 제공자 인증과 연결 상태를 확인한다."
    },
    "completeChannelConnection": {
      "method": "POST",
      "path": "/integrations/channel/complete",
      "summary": "외부 알림 채널 인증 완료",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/ChannelConnectionCallback"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/ChannelConnection"
      },
      "uiErrorAction": "일회용 인증 상태와 실제 채널 권한을 검증한다."
    },
    "acknowledgeRequest": {
      "method": "POST",
      "path": "/requests/{request_id}/acknowledge",
      "summary": "일반 알림 명시 확인",
      "pathParams": [
        "request_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/Empty"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Confirmation"
      },
      "uiErrorAction": "해당 요청의 명시 확인을 기록하고 완료 조건은 별도 유지한다."
    },
    "getWorkflowNotificationPreference": {
      "method": "GET",
      "path": "/workflows/{workflow_id}/notification-preferences",
      "summary": "본인 업무별 알림 간격 조회",
      "pathParams": [
        "workflow_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/WorkflowNotificationPreference"
      },
      "uiErrorAction": "본인 업무별 간격과 기본값을 확인한다."
    },
    "updateWorkflowNotificationPreference": {
      "method": "PATCH",
      "path": "/workflows/{workflow_id}/notification-preferences",
      "summary": "본인 업무별 알림 간격 변경",
      "pathParams": [
        "workflow_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/WorkflowNotificationPreferencePatch"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/WorkflowNotificationPreference"
      },
      "uiErrorAction": "본인 간격 범위 및 기본값 복귀를 확인한다."
    },
    "choosePdfOnlyPreservation": {
      "method": "POST",
      "path": "/report-revisions/{revision_id}/backup-preservation",
      "summary": "버전별 PDF 단독 보존 선택",
      "pathParams": [
        "revision_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/BackupPreservationInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/BackupPreservationChoice"
      },
      "uiErrorAction": "검증된 PDF와 해당 버전의 보존 선택을 확인한다."
    },
    "listTemplateRegistrations": {
      "method": "GET",
      "path": "/template-registrations",
      "summary": "listTemplateRegistrations",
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
        },
        {
          "name": "company_id",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string",
            "format": "uuid"
          }
        }
      ],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/TemplateRegistrationList"
      },
      "uiErrorAction": ""
    },
    "createTemplateRegistration": {
      "method": "POST",
      "path": "/template-registrations",
      "summary": "createTemplateRegistration",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/RegistrationCreate"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Registration"
      },
      "uiErrorAction": ""
    },
    "getTemplateRegistration": {
      "method": "GET",
      "path": "/template-registrations/{registration_id}",
      "summary": "getTemplateRegistration",
      "pathParams": [
        "registration_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/Registration"
      },
      "uiErrorAction": ""
    },
    "updateTemplateRegistration": {
      "method": "PATCH",
      "path": "/template-registrations/{registration_id}",
      "summary": "updateTemplateRegistration",
      "pathParams": [
        "registration_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/RegistrationUpdate"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Registration"
      },
      "uiErrorAction": ""
    },
    "retryTemplateAnalysis": {
      "method": "POST",
      "path": "/template-registrations/{registration_id}/analyze",
      "summary": "retryTemplateAnalysis",
      "pathParams": [
        "registration_id"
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
        "$ref": "#/components/schemas/Registration"
      },
      "uiErrorAction": ""
    },
    "validateTemplateRegistration": {
      "method": "POST",
      "path": "/template-registrations/{registration_id}/validate",
      "summary": "validateTemplateRegistration",
      "pathParams": [
        "registration_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/RegistrationValidate"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Registration"
      },
      "uiErrorAction": ""
    },
    "cancelTemplateRegistration": {
      "method": "POST",
      "path": "/template-registrations/{registration_id}/cancel",
      "summary": "cancelTemplateRegistration",
      "pathParams": [
        "registration_id"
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
        "$ref": "#/components/schemas/Registration"
      },
      "uiErrorAction": ""
    },
    "activateTemplateRegistration": {
      "method": "POST",
      "path": "/template-registrations/{registration_id}/activate",
      "summary": "activateTemplateRegistration",
      "pathParams": [
        "registration_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/RegistrationActivate"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/TemplateVersionSummary"
      },
      "uiErrorAction": ""
    },
    "finalizePersonalReport": {
      "method": "POST",
      "path": "/reports/{report_id}/finalize",
      "summary": "finalizePersonalReport",
      "pathParams": [
        "report_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/PersonalFinalizeInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/PersonalFinalization"
      },
      "uiErrorAction": ""
    },
    "forkTemplateFromRevision": {
      "method": "POST",
      "path": "/templates/from-revision",
      "summary": "forkTemplateFromRevision",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/RevisionForkInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/Registration"
      },
      "uiErrorAction": ""
    },
    "listMyCompanies": {
      "method": "GET",
      "path": "/companies/mine",
      "summary": "listMyCompanies",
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
        "$ref": "#/components/schemas/MyCompanyList"
      },
      "uiErrorAction": ""
    },
    "listCompanyMembers": {
      "method": "GET",
      "path": "/admin/companies/{company_id}/members",
      "summary": "listCompanyMembers",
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
          "description": "회사 관리자가 구성원 검색과 권한 판정에 사용할 명단의 페이지 크기입니다.",
          "schema": {
            "type": "integer",
            "minimum": 1,
            "maximum": 1000,
            "default": 20
          }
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
    "lookupCompanyMember": {
      "method": "POST",
      "path": "/admin/companies/{company_id}/members/lookup",
      "summary": "lookupCompanyMember",
      "pathParams": [
        "company_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/CompanyLookupInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyLookupResult"
      },
      "uiErrorAction": ""
    },
    "setCompanyMembership": {
      "method": "PUT",
      "path": "/admin/companies/{company_id}/members/{user_id}",
      "summary": "setCompanyMembership",
      "pathParams": [
        "company_id",
        "user_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/CompanyMembershipSet"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyMember"
      },
      "uiErrorAction": ""
    },
    "renameCompany": {
      "method": "PATCH",
      "path": "/admin/companies/{company_id}",
      "summary": "renameCompany",
      "pathParams": [
        "company_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/CompanyRename"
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
    "listCompanyTeams": {
      "method": "GET",
      "path": "/admin/companies/{company_id}/teams",
      "summary": "listCompanyTeams",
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
        "$ref": "#/components/schemas/CompanyTeamList"
      },
      "uiErrorAction": ""
    },
    "createCompanyTeam": {
      "method": "POST",
      "path": "/admin/companies/{company_id}/teams",
      "summary": "createCompanyTeam",
      "pathParams": [
        "company_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/CompanyTeamCreate"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyTeam"
      },
      "uiErrorAction": ""
    },
    "attachCompanyTeam": {
      "method": "POST",
      "path": "/admin/companies/{company_id}/teams/attach",
      "summary": "attachCompanyTeam",
      "pathParams": [
        "company_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/CompanyTeamAttach"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyTeam"
      },
      "uiErrorAction": ""
    },
    "setCompanyTeamMembership": {
      "method": "PUT",
      "path": "/admin/companies/{company_id}/teams/{org_id}/members/{user_id}",
      "summary": "setCompanyTeamMembership",
      "pathParams": [
        "company_id",
        "org_id",
        "user_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/TeamMembershipSet"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyTeam"
      },
      "uiErrorAction": ""
    },
    "retireCompanyTeam": {
      "method": "POST",
      "path": "/admin/companies/{company_id}/teams/{org_id}/retire",
      "summary": "retireCompanyTeam",
      "pathParams": [
        "company_id",
        "org_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/CompanyTeamRetire"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyTeam"
      },
      "uiErrorAction": ""
    },
    "getCompanyWorkSummary": {
      "method": "GET",
      "path": "/admin/companies/{company_id}/work-summary",
      "summary": "getCompanyWorkSummary",
      "pathParams": [
        "company_id"
      ],
      "queryParams": [
        {
          "name": "start_at",
          "in": "query",
          "required": true,
          "schema": {
            "type": "string",
            "format": "date-time"
          }
        },
        {
          "name": "end_at",
          "in": "query",
          "required": true,
          "schema": {
            "type": "string",
            "format": "date-time"
          }
        },
        {
          "name": "org_id",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string",
            "format": "uuid"
          }
        }
      ],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyWorkSummary"
      },
      "uiErrorAction": ""
    },
    "listCompanyWorkflows": {
      "method": "GET",
      "path": "/admin/companies/{company_id}/workflows",
      "summary": "listCompanyWorkflows",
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
        },
        {
          "name": "start_at",
          "in": "query",
          "description": "업무 생성 시각의 시작값(포함). end_at과 함께 지정합니다.",
          "required": false,
          "schema": {
            "type": "string",
            "format": "date-time"
          }
        },
        {
          "name": "end_at",
          "in": "query",
          "description": "업무 생성 시각의 종료값(미포함). start_at과 함께 지정합니다.",
          "required": false,
          "schema": {
            "type": "string",
            "format": "date-time"
          }
        },
        {
          "name": "org_id",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string",
            "format": "uuid"
          }
        }
      ],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyWorkItemList"
      },
      "uiErrorAction": ""
    },
    "getCompanyUsage": {
      "method": "GET",
      "path": "/admin/companies/{company_id}/usage",
      "summary": "getCompanyUsage",
      "pathParams": [
        "company_id"
      ],
      "queryParams": [
        {
          "name": "start_at",
          "in": "query",
          "required": true,
          "schema": {
            "type": "string",
            "format": "date-time"
          }
        },
        {
          "name": "end_at",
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
        "$ref": "#/components/schemas/CompanyUsage"
      },
      "uiErrorAction": ""
    },
    "listCompanyAssets": {
      "method": "GET",
      "path": "/companies/{company_id}/assets",
      "summary": "listCompanyAssets",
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
        },
        {
          "name": "kind",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string",
            "enum": [
              "document",
              "template",
              "report"
            ]
          }
        },
        {
          "name": "org_id",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string",
            "format": "uuid"
          }
        }
      ],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyAssetList"
      },
      "uiErrorAction": ""
    },
    "importCompanyDocument": {
      "method": "POST",
      "path": "/admin/companies/{company_id}/documents",
      "summary": "importCompanyDocument",
      "pathParams": [
        "company_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/CompanyDocumentImport"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyDocumentResult"
      },
      "uiErrorAction": ""
    },
    "copyDocumentToCompany": {
      "method": "POST",
      "path": "/admin/companies/{company_id}/documents/copy",
      "summary": "copyDocumentToCompany",
      "pathParams": [
        "company_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/CompanyCopyInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyDocumentResult"
      },
      "uiErrorAction": ""
    },
    "listCompanyGrants": {
      "method": "GET",
      "path": "/admin/companies/{company_id}/grants",
      "summary": "listCompanyGrants",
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
        },
        {
          "name": "resource_id",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string",
            "format": "uuid"
          }
        }
      ],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyGrantList"
      },
      "uiErrorAction": ""
    },
    "setCompanyGrant": {
      "method": "PUT",
      "path": "/admin/companies/{company_id}/grants",
      "summary": "setCompanyGrant",
      "pathParams": [
        "company_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/CompanyGrantSet"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyGrant"
      },
      "uiErrorAction": ""
    },
    "reassignCompanyWorkflow": {
      "method": "POST",
      "path": "/admin/companies/{company_id}/workflows/{workflow_id}/reassign",
      "summary": "reassignCompanyWorkflow",
      "pathParams": [
        "company_id",
        "workflow_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/ReassignInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyWorkItem"
      },
      "uiErrorAction": ""
    },
    "reassignCompanySchedule": {
      "method": "POST",
      "path": "/admin/companies/{company_id}/schedules/{schedule_id}/reassign",
      "summary": "reassignCompanySchedule",
      "pathParams": [
        "company_id",
        "schedule_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/CompanyScheduleReassign"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyScheduleSummary"
      },
      "uiErrorAction": ""
    },
    "previewCompanyAssetDelete": {
      "method": "POST",
      "path": "/admin/companies/{company_id}/assets/delete-preview",
      "summary": "previewCompanyAssetDelete",
      "pathParams": [
        "company_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/CompanyAssetRef"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyAssetDeletePreview"
      },
      "uiErrorAction": ""
    },
    "deleteCompanyAsset": {
      "method": "POST",
      "path": "/admin/companies/{company_id}/assets/delete",
      "summary": "deleteCompanyAsset",
      "pathParams": [
        "company_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/CompanyAssetDeleteConfirm"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyAssetDeletion"
      },
      "uiErrorAction": ""
    },
    "setCompanyTemplateEnabled": {
      "method": "PATCH",
      "path": "/admin/companies/{company_id}/templates/{template_id}",
      "summary": "setCompanyTemplateEnabled",
      "pathParams": [
        "company_id",
        "template_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/TemplateVersionEnable"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/TemplateVersionSummary"
      },
      "uiErrorAction": ""
    },
    "importOwnerBackup": {
      "method": "POST",
      "path": "/backups/import-v2",
      "summary": "importOwnerBackup",
      "pathParams": [],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/OwnerBackupImport"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/OwnerBackupResult"
      },
      "uiErrorAction": ""
    },
    "previewDocumentClassification": {
      "method": "POST",
      "path": "/documents/{document_id}/classification/preview",
      "summary": "문서 등급 변경 영향 미리보기",
      "pathParams": [
        "document_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/ClassificationPreviewInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/ClassificationPreview"
      },
      "uiErrorAction": ""
    },
    "updateSourceClassificationDefault": {
      "method": "PUT",
      "path": "/sources/{source_id}/classification-defaults/{scope_type}/{scope_id}",
      "summary": "자동 수집 출처의 범위별 기본 등급 변경",
      "pathParams": [
        "source_id",
        "scope_type",
        "scope_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/SourceClassificationDefaultInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/SourceClassificationDefault"
      },
      "uiErrorAction": ""
    },
    "listCompanyPcInputSources": {
      "method": "GET",
      "path": "/companies/{company_id}/pc-input-sources",
      "summary": "회사별 개인 PC 입력 출처 목록 조회",
      "pathParams": [
        "company_id"
      ],
      "queryParams": [
        {
          "name": "owner_only",
          "in": "query",
          "description": "true이면 관리자와 공유 권한 보유자도 본인이 지정한 출처만 조회한다. 생략하거나 false이면 기존 조회 범위를 유지한다.",
          "schema": {
            "type": "string",
            "enum": [
              "true",
              "false"
            ]
          }
        },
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
        "$ref": "#/components/schemas/CompanyPcInputSourceList"
      },
      "uiErrorAction": "회사 멤버십과 업무 접근 권한을 확인하고 목록을 새로 고친다."
    },
    "designateCompanyPcInputSource": {
      "method": "POST",
      "path": "/companies/{company_id}/pc-input-sources",
      "summary": "개인 PC 입력 출처를 회사에 지정",
      "pathParams": [
        "company_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/CompanyPcInputSourceDesignationInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyPcInputSource"
      },
      "uiErrorAction": "source 종류·소유자·연결 권한과 회사 멤버십을 확인한다."
    },
    "revokeCompanyPcInputSource": {
      "method": "POST",
      "path": "/companies/{company_id}/pc-input-sources/{designation_id}/revoke",
      "summary": "회사별 개인 PC 입력 출처 지정 철회",
      "pathParams": [
        "company_id",
        "designation_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/CompanyPcInputSourceRevokeInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyPcInputSource"
      },
      "uiErrorAction": "지정 버전을 새로 조회하고 owner 권한을 확인한다."
    },
    "getCompanyPcInputSourceClassificationDefault": {
      "method": "GET",
      "path": "/companies/{company_id}/pc-input-sources/{designation_id}/classification-default",
      "summary": "회사별 PC 입력 출처 기밀 기본값 조회",
      "pathParams": [
        "company_id",
        "designation_id"
      ],
      "queryParams": [],
      "body": {},
      "contentType": "",
      "responseType": "application/json",
      "csrf": false,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyPcInputSource"
      },
      "uiErrorAction": ""
    },
    "updateCompanyPcInputSourceClassificationDefault": {
      "method": "PUT",
      "path": "/companies/{company_id}/pc-input-sources/{designation_id}/classification-default",
      "summary": "회사별 PC 입력 출처 기밀 기본값 변경",
      "pathParams": [
        "company_id",
        "designation_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/CompanyPcInputSourceDefaultInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/CompanyPcInputSource"
      },
      "uiErrorAction": ""
    },
    "requestDocumentClassification": {
      "method": "POST",
      "path": "/documents/{document_id}/classification/requests",
      "summary": "문서 등급 변경 요청",
      "pathParams": [
        "document_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/ClassificationRequestInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/ClassificationRequest"
      },
      "uiErrorAction": ""
    },
    "previewReportClassification": {
      "method": "POST",
      "path": "/reports/{report_id}/classification/preview",
      "summary": "보고서 등급 상향 영향 미리보기",
      "pathParams": [
        "report_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/ClassificationPreviewInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": false,
      "responseSchema": {
        "$ref": "#/components/schemas/ClassificationPreview"
      },
      "uiErrorAction": ""
    },
    "requestReportClassification": {
      "method": "POST",
      "path": "/reports/{report_id}/classification/requests",
      "summary": "보고서 등급 변경 요청",
      "pathParams": [
        "report_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/ClassificationRequestInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/ClassificationRequest"
      },
      "uiErrorAction": ""
    },
    "listClassificationRequests": {
      "method": "GET",
      "path": "/classification-requests",
      "summary": "등급 변경 요청 목록",
      "pathParams": [],
      "queryParams": [
        {
          "name": "status",
          "in": "query",
          "required": false,
          "schema": {
            "type": "string",
            "enum": [
              "pending",
              "approved",
              "rejected",
              "expired",
              "owner_confirmed"
            ]
          }
        },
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
        "$ref": "#/components/schemas/ClassificationRequestList"
      },
      "uiErrorAction": ""
    },
    "decideClassificationRequest": {
      "method": "POST",
      "path": "/classification-requests/{request_id}/decision",
      "summary": "등급 변경 승인 또는 반려",
      "pathParams": [
        "request_id"
      ],
      "queryParams": [],
      "body": {
        "$ref": "#/components/schemas/ClassificationDecisionInput"
      },
      "contentType": "application/json",
      "responseType": "application/json",
      "csrf": true,
      "idempotency": true,
      "responseSchema": {
        "$ref": "#/components/schemas/ClassificationRequest"
      },
      "uiErrorAction": ""
    }
  },
  "schemas": {
    "TeamMemberLookupInput": {
      "type": "object",
      "properties": {
        "email": {
          "type": "string",
          "format": "email"
        }
      },
      "required": [
        "email"
      ],
      "additionalProperties": false
    },
    "TeamMemberAddInput": {
      "type": "object",
      "properties": {
        "expected_revision": {
          "type": "integer",
          "format": "int64",
          "minimum": 1
        },
        "expected_state": {
          "type": "string",
          "enum": [
            "absent",
            "inactive",
            "member"
          ]
        }
      },
      "required": [
        "expected_revision",
        "expected_state"
      ],
      "additionalProperties": false
    },
    "TeamMemberLookupResult": {
      "type": "object",
      "properties": {
        "user_id": {
          "type": [
            "string",
            "null"
          ],
          "format": "uuid"
        },
        "membership_state": {
          "type": [
            "string",
            "null"
          ],
          "enum": [
            "absent",
            "inactive",
            "member",
            "admin",
            null
          ]
        },
        "team_revision": {
          "type": "integer",
          "format": "int64",
          "minimum": 1
        }
      },
      "required": [
        "user_id",
        "membership_state",
        "team_revision"
      ],
      "additionalProperties": false
    },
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
    "NicknameInput": {
      "type": "object",
      "properties": {
        "nickname": {
          "type": "string",
          "minLength": 2,
          "maxLength": 30,
          "description": "NFC 정규화 후 예약어·욕설 차단"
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
    "TemplateList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/PersonalTemplate"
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
    "TemplateEnabled": {
      "type": "object",
      "properties": {
        "enabled": {
          "type": "boolean"
        }
      },
      "required": [
        "enabled"
      ],
      "additionalProperties": false
    },
    "TemplateUpload": {
      "type": "object",
      "properties": {
        "metadata": {
          "type": "string",
          "description": "제목·JSON Schema·DOCX 매핑·버전별 input_roles를 포함하는 JSON. input_roles는 InputRole 구조를 따르며 필수 여부는 양식 작성자만 정한다."
        },
        "markdown": {
          "type": "string",
          "format": "binary"
        },
        "docx": {
          "type": "string",
          "format": "binary"
        }
      },
      "required": [
        "metadata",
        "markdown",
        "docx"
      ],
      "additionalProperties": false
    },
    "SupportInput": {
      "type": "object",
      "properties": {
        "type": {
          "type": "string"
        },
        "body": {
          "type": "string"
        }
      },
      "required": [
        "type",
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
    "LoginStart": {
      "type": "object",
      "properties": {
        "return_to": {
          "type": "string",
          "description": "인증 후 이동할 허용된 서비스 내부 주소"
        },
        "requested_scopes": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "identity",
              "drive_read",
              "drive_write",
              "gmail_send"
            ]
          },
          "description": "동의를 요청할 외부 서비스 권한 범위 목록. 값: identity=사용자 식별 동의; drive_read=Drive 읽기 동의; drive_write=Drive 쓰기 동의; gmail_send=Gmail 발송 동의"
        }
      },
      "additionalProperties": false,
      "required": [
        "requested_scopes"
      ],
      "description": "Google 로그인 시작 요청"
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
    "Integration": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "외부 서비스 연동 정보의 고유 ID."
        },
        "provider": {
          "type": "string",
          "description": "외부 서비스 제공자"
        },
        "granted_scopes": {
          "type": "array",
          "items": {
            "type": "string"
          },
          "description": "동의한 외부 서비스 권한 범위 목록"
        },
        "status": {
          "type": "string",
          "enum": [
            "active",
            "reauth_required",
            "revoked",
            "disconnected"
          ],
          "description": "외부 서비스 연동 정보의 처리 상태. 값: active=활성; reauth_required=직접 재승인 필요; revoked=권한 철회; disconnected=연결 해제"
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "provider",
        "granted_scopes",
        "status"
      ],
      "description": "외부 서비스 연동 정보"
    },
    "Source": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "입력·저장 위치 정보의 고유 ID."
        },
        "kind": {
          "type": "string",
          "enum": [
            "drive",
            "pc"
          ],
          "description": "입력·저장 위치 정보에서 구분하는 종류. 값: drive=Google Drive; pc=브라우저 PC"
        },
        "purpose": {
          "type": "string",
          "enum": [
            "input",
            "output"
          ],
          "description": "용도. 값: input=입력용; output=저장·출력용"
        },
        "integration_id": {
          "type": "string",
          "format": "uuid",
          "description": "외부 연동 식별자"
        },
        "device_id": {
          "type": "string",
          "format": "uuid",
          "description": "기기 식별자"
        },
        "locator": {
          "type": "string",
          "description": "Drive 파일·폴더 ID 또는 브라우저에 보관된 PC 핸들의 식별자"
        },
        "status": {
          "type": "string",
          "description": "등록된 입력·저장 위치의 현재 접근/연결 상태. 실제 조작 권한은 다시 검사한다."
        },
        "classification_defaults": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/SourceClassificationDefault"
          },
          "description": "현재 사용자에게 허용된 개인·회사·독립 조직별 새 자료 기본 등급 설정"
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "kind",
        "purpose",
        "locator",
        "status",
        "classification_defaults"
      ],
      "description": "입력·저장 위치 정보"
    },
    "SourceInput": {
      "type": "object",
      "properties": {
        "kind": {
          "type": "string",
          "enum": [
            "drive",
            "pc"
          ],
          "description": "입력·저장 위치 등록 요청에서 구분하는 종류. 값: drive=Google Drive; pc=브라우저 PC"
        },
        "purpose": {
          "type": "string",
          "enum": [
            "input",
            "output"
          ],
          "description": "용도. 값: input=입력용; output=저장·출력용"
        },
        "integration_id": {
          "type": "string",
          "format": "uuid",
          "description": "외부 연동 식별자"
        },
        "device_id": {
          "type": "string",
          "format": "uuid",
          "description": "기기 식별자"
        },
        "locator": {
          "type": "string",
          "description": "Drive 파일·폴더 ID 또는 브라우저에 보관된 PC 핸들의 식별자"
        }
      },
      "additionalProperties": false,
      "required": [
        "kind",
        "purpose",
        "locator"
      ],
      "description": "입력·저장 위치 등록 요청"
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
        "role_mappings": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/InputRoleMapping"
          },
          "maxItems": 16,
          "description": "일정 버전의 입력 역할별 자동 수집 출처와 검색 조건. 반복 회차마다 이 설정을 고정한다."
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
      "description": "보고서 작성 기본 설정. input_modes에 automatic이 있으면 자동 수집 역할마다 role_mappings를 지정한다."
    },
    "Settings": {
      "type": "object",
      "properties": {
        "settings_version": {
          "type": "integer",
          "format": "int64",
          "description": "사용자 설정 변경 번호"
        },
        "timezone": {
          "type": "string",
          "description": "시간대"
        },
        "defaults": {
          "$ref": "#/components/schemas/ReportDefaults",
          "description": "기본값"
        },
        "alarm_interval_min": {
          "type": "integer",
          "format": "int32",
          "minimum": 5,
          "maximum": 120,
          "description": "인증된 본인의 기본 반복 알림 간격(분), 5~120, 기본 30"
        },
        "sound_enabled": {
          "type": "boolean",
          "description": "알림음 활성화"
        },
        "all_alerts_excluded": {
          "type": "boolean",
          "description": "모든 채널 알림 제외 여부"
        },
        "deletion_default": {
          "type": "string",
          "enum": [
            "ask",
            "source_only",
            "include_derived"
          ],
          "description": "원본 삭제 시 기본 선택 방식. 값: ask=항상 묻기; source_only=원본만 삭제; include_derived=파생 자료까지 포함"
        },
        "version_display": {
          "type": "string",
          "enum": [
            "numeric",
            "text"
          ],
          "description": "숫자형 기본 vN / 문자형 최 N회 반복, 공간 부족 시 최 x N",
          "default": "numeric"
        },
        "guide_progress": {
          "$ref": "#/components/schemas/GuideProgress",
          "description": "사용 가이드 진행 상태"
        }
      },
      "additionalProperties": false,
      "required": [
        "settings_version",
        "timezone",
        "defaults",
        "alarm_interval_min",
        "sound_enabled",
        "all_alerts_excluded",
        "deletion_default",
        "version_display",
        "guide_progress"
      ],
      "description": "사용자 설정"
    },
    "SettingsPatch": {
      "type": "object",
      "properties": {
        "expected_settings_version": {
          "type": "integer",
          "format": "int64",
          "description": "요청자가 알고 있는 설정 변경 번호"
        },
        "timezone": {
          "type": "string",
          "description": "시간대"
        },
        "defaults": {
          "$ref": "#/components/schemas/ReportDefaults",
          "description": "기본값"
        },
        "alarm_interval_min": {
          "type": "integer",
          "format": "int32",
          "minimum": 5,
          "maximum": 120,
          "description": "반복 알림 간격(분)"
        },
        "sound_enabled": {
          "type": "boolean",
          "description": "알림음 활성화"
        },
        "deletion_default": {
          "type": "string",
          "enum": [
            "ask",
            "source_only",
            "include_derived"
          ],
          "description": "원본 삭제 시 기본 선택 방식. 값: ask=항상 묻기; source_only=원본만 삭제; include_derived=파생 자료까지 포함"
        },
        "version_display": {
          "type": "string",
          "enum": [
            "numeric",
            "text"
          ],
          "description": "숫자형 numeric(기본), 문자형 text(최 반복·공간 부족 축약). 표시 변경만으로 기존 승인 출력물·파일명·해시·제목·정식 버전·권한 변경 금지."
        }
      },
      "additionalProperties": false,
      "required": [
        "expected_settings_version"
      ],
      "description": "사용자 설정 변경 요청"
    },
    "GuideProgress": {
      "type": "object",
      "properties": {
        "step": {
          "type": "integer",
          "format": "int32",
          "minimum": 1,
          "maximum": 5,
          "description": "단계"
        },
        "completed": {
          "type": "boolean",
          "description": "가이드 완료 여부"
        },
        "skipped": {
          "type": "boolean",
          "description": "건너뜀"
        }
      },
      "additionalProperties": false,
      "required": [
        "step",
        "completed",
        "skipped"
      ],
      "description": "사용 가이드 진행 상태"
    },
    "AdminTeamMember": {
      "type": "object",
      "properties": {
        "user_id": {
          "type": "string",
          "format": "uuid",
          "description": "팀 구성원 식별자"
        },
        "display_name": {
          "type": "string",
          "description": "팀 구성원 표시 이름"
        },
        "email": {
          "type": "string",
          "format": "email",
          "description": "관리 대상인 활성 팀 구성원의 계정 이메일"
        },
        "all_alerts_excluded": {
          "type": "boolean",
          "description": "전체 알림 제외 여부"
        }
      },
      "required": [
        "user_id",
        "display_name",
        "all_alerts_excluded"
      ],
      "additionalProperties": false,
      "description": "팀 관리자가 부재와 알림 제외를 관리할 수 있는 활성 구성원"
    },
    "AdminTeamMemberList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/AdminTeamMember"
          }
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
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
      "additionalProperties": false,
      "description": "팀 관리 대상 구성원 목록"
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
    "AbsenceInput": {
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
        "start_at",
        "end_at",
        "timezone"
      ],
      "description": "부재 기간 등록 입력"
    },
    "Channel": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "외부 알림 목적지의 고유 ID."
        },
        "provider": {
          "type": "string",
          "enum": [
            "slack",
            "discord"
          ],
          "description": "외부 서비스 제공자. 값: slack=Slack 알림 채널; discord=Discord 알림 채널"
        },
        "target_ref": {
          "type": "string",
          "description": "외부 알림 목적지 참조"
        },
        "enabled": {
          "type": "boolean",
          "description": "활성화"
        },
        "status": {
          "type": "string",
          "description": "외부 알림 목적지의 연결·검증 상태."
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "provider",
        "target_ref",
        "enabled",
        "status"
      ],
      "description": "외부 알림 목적지"
    },
    "ChannelInput": {
      "type": "object",
      "properties": {
        "provider": {
          "type": "string",
          "enum": [
            "slack",
            "discord"
          ],
          "description": "외부 서비스 제공자. 값: slack=Slack 알림 채널; discord=Discord 알림 채널"
        },
        "integration_id": {
          "type": "string",
          "format": "uuid",
          "description": "외부 연동 식별자"
        },
        "target_ref": {
          "type": "string",
          "description": "외부 알림 목적지 참조"
        }
      },
      "additionalProperties": false,
      "required": [
        "provider",
        "integration_id",
        "target_ref"
      ],
      "description": "외부 알림 목적지 등록 요청"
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
        "input_roles": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/InputRole"
          },
          "maxItems": 16,
          "description": "이 양식 버전의 입력 역할 정의. 존재하면 작성자의 원본 정의를 반환한다."
        },
        "definition_format": {
          "type": "string",
          "enum": [
            "docx_v1",
            "flow_v2"
          ]
        },
        "calculation_mode": {
          "type": "string",
          "enum": [
            "none",
            "declarative",
            "domain"
          ],
          "description": "flow_v2 양식의 서버 계산 방식. 속성이 없으면 구버전 양식이거나 계산 모드를 알 수 없는 상태이며, 이를 예약·실행 지원으로 추정하지 않는다."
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
      "description": "보고서 양식. schema와 input_roles는 해당 버전의 공개 항목·입력 역할 계약을 반환한다. 비공개 DOCX 매핑과 S3 객체 정보는 노출하지 않는다."
    },
    "PersonalTemplate": {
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
        "input_roles": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/InputRole"
          },
          "maxItems": 16,
          "description": "이 개인 양식 버전의 입력 역할 정의. 존재하면 작성자의 원본 정의를 반환한다."
        },
        "enabled": {
          "type": "boolean",
          "description": "개인 양식 버전의 사용 가능 상태"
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
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "template_key",
        "version",
        "title",
        "schema",
        "enabled"
      ],
      "description": "보고서 양식. schema와 input_roles는 해당 버전의 공개 항목·입력 역할 계약을 반환한다. 비공개 DOCX 매핑과 S3 객체 정보는 노출하지 않는다."
    },
    "DeviceInput": {
      "type": "object",
      "properties": {
        "device_id": {
          "type": "string",
          "format": "uuid",
          "description": "기기 식별자"
        }
      },
      "additionalProperties": false,
      "required": [
        "device_id"
      ],
      "description": "등록 기기 입력"
    },
    "Device": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "기기 활성의 고유 ID."
        },
        "last_seen_at": {
          "type": "string",
          "format": "date-time",
          "description": "기기의 마지막 활성 확인 시각"
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "last_seen_at"
      ],
      "description": "기기 활성 상태"
    },
    "Workflow": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "업무 기록의 고유 ID."
        },
        "owner_id": {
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
        "active_run_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "현재 활성 작성 실행 식별자"
        },
        "history_summary": {
          "type": "object",
          "additionalProperties": false,
          "required": [
            "title",
            "latest_approved_at"
          ],
          "properties": {
            "title": {
              "type": "string"
            },
            "latest_approved_at": {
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
          }
        },
        "latest_report_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "최신 보고서 식별자"
        },
        "created_at": {
          "type": "string",
          "format": "date-time",
          "description": "생성 시각"
        },
        "actor_scope": {
          "$ref": "#/components/schemas/ActorScope"
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "owner_id",
        "active_run_id",
        "latest_report_id",
        "created_at"
      ],
      "description": "업무 기록"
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
          "description": "해결이 필요한 처리 단계. 필수 역할 누락 또는 모호한 자동 후보로 입력 보완이 필요하면 input_collection."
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
          "description": "공통 준비 게이트 결과. 역할 정의 양식은 모든 필수 역할의 유효 입력과 전체 유효 입력 1개 이상을 요구한다. 자동 후보가 모호하거나 선택 파일의 schema/key 검증이 끝나지 않으면 false다. 선택 역할의 누락·실패·제외는 차단하지 않는다. 역할 정의가 없는 기존 양식은 비제외 전체 선택 입력 준비 규칙을 유지한다. 입력 수집 완료·권한 확인 후 계산되며 생성 snapshot/job 등록 직전에 같은 Run 잠금 아래 다시 계산한다."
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
        "role_mappings": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/InputRoleMapping"
          },
          "maxItems": 16,
          "description": "업무 실행에 고정된 자동 수집 입력 역할별 출처와 검색 조건."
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
      "description": "업무 작성 실행 상태. 필수 역할은 모두 준비되어야 input_ready=true이며 선택 역할 누락은 표시하되 준비를 차단하지 않는다."
    },
    "StartInput": {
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
          "description": "작성자가 선택할 수 있는 활성 양식의 버전 ID. 업무 시작 시 권한을 확인하고 실행에 고정한다."
        },
        "source_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uuid"
          },
          "description": "입력·저장 위치 식별자 목록"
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
          "type": "string",
          "format": "date-time",
          "description": "마감 시각"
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
        },
        "role_mappings": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/InputRoleMapping"
          },
          "maxItems": 16,
          "description": "선택 양식의 자동 수집 역할별 출처와 검색 조건. 각 source_ids는 이 요청의 source_ids에 포함되어야 한다."
        }
      },
      "additionalProperties": false,
      "required": [
        "template_id",
        "input_modes",
        "source_ids"
      ],
      "description": "새 업무 시작 요청. role_mappings는 자동 수집 조건을 역할별로 고정하며 직접/라이브러리 입력의 역할 연결은 실제 InputSelection.role_id로 지정한다."
    },
    "StartResult": {
      "type": "object",
      "properties": {
        "workflow": {
          "$ref": "#/components/schemas/Workflow",
          "description": "업무"
        },
        "run": {
          "$ref": "#/components/schemas/Run",
          "description": "작성 실행"
        }
      },
      "additionalProperties": false,
      "required": [
        "workflow",
        "run"
      ],
      "description": "업무 시작 결과"
    },
    "ScheduleInput": {
      "type": "object",
      "properties": {
        "frequency": {
          "type": "string",
          "enum": [
            "daily",
            "weekly",
            "monthly"
          ],
          "description": "주기. 값: daily=매일; weekly=매주; monthly=매월"
        },
        "timezone": {
          "type": "string",
          "description": "시간대"
        },
        "local_time": {
          "type": "string",
          "pattern": "^([01][0-9]|2[0-3]):[0-5][0-9]$",
          "description": "사용자 시간대의 예정 실행 시각"
        },
        "weekday": {
          "type": "integer",
          "format": "int32",
          "minimum": 0,
          "maximum": 6,
          "description": "요일. 0=월요일, 6=일요일"
        },
        "month_day": {
          "type": "integer",
          "format": "int32",
          "minimum": 1,
          "maximum": 31,
          "description": "매월 실행 날짜"
        },
        "period_rule": {
          "type": "object",
          "additionalProperties": true,
          "description": "보고 기간 산정 규칙"
        },
        "defaults": {
          "$ref": "#/components/schemas/ReportDefaults",
          "description": "기본값"
        },
        "enabled": {
          "type": "boolean",
          "description": "활성화"
        }
      },
      "additionalProperties": false,
      "required": [
        "frequency",
        "timezone",
        "local_time",
        "period_rule",
        "defaults",
        "enabled"
      ],
      "description": "정기 일정 입력"
    },
    "Schedule": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "정기 일정의 고유 ID."
        },
        "schedule_version": {
          "type": "integer",
          "format": "int64",
          "description": "정기 일정 버전"
        },
        "config": {
          "$ref": "#/components/schemas/ScheduleInput",
          "description": "구성"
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
          ],
          "description": "회사가 소유한 일정의 현재 담당자. 재배정 대기 상태면 null. 개인 일정에서는 생략한다."
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "schedule_version",
        "config"
      ],
      "description": "정기 일정"
    },
    "SchedulePatch": {
      "type": "object",
      "properties": {
        "expected_schedule_version": {
          "type": "integer",
          "format": "int64",
          "description": "요청자가 알고 있는 일정 변경 번호"
        },
        "apply_template_to_pending": {
          "type": "boolean",
          "default": false,
          "description": "양식 변경을 미실행 scheduled·queued 회차에도 적용. 양식 외 설정은 유지한다."
        },
        "config": {
          "$ref": "#/components/schemas/ScheduleInput",
          "description": "구성"
        }
      },
      "additionalProperties": false,
      "required": [
        "expected_schedule_version",
        "config"
      ],
      "description": "정기 일정 변경 요청"
    },
    "Occurrence": {
      "type": "object",
      "properties": {
        "schedule_version": {
          "type": "integer",
          "format": "int64",
          "description": "회차 생성 시 고정한 정기 일정 버전"
        },
        "template_action_required": {
          "type": "boolean",
          "description": "원본 만료·권한 회수 등으로 양식 재선택이 필요한 미실행 회차"
        },
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "예약 실행 회차의 고유 ID."
        },
        "schedule_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "정기 일정 식별자"
            },
            {
              "type": "null"
            }
          ],
          "description": "정기 일정 식별자 연결이 삭제된 유효 이력에서만 null. 실행에 필요한 참조가 없으면 신규 동작 금지."
        },
        "scheduled_at": {
          "type": "string",
          "format": "date-time",
          "description": "예약 시각"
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
        "status": {
          "type": "string",
          "enum": [
            "scheduled",
            "queued",
            "started",
            "cancelled"
          ],
          "description": "예약 실행 회차의 처리 상태. 값: scheduled=예약 예정; queued=예약 실행 대기열 등록; started=실행 시작; cancelled=취소됨"
        },
        "workflow_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "업무 식별자"
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "schedule_version",
        "schedule_id",
        "scheduled_at",
        "period_start",
        "period_end",
        "status",
        "workflow_id"
      ],
      "description": "예약 실행 회차"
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
    "InputSelection": {
      "type": "object",
      "properties": {
        "source_kind": {
          "type": "string",
          "enum": [
            "drive",
            "pc",
            "direct",
            "recording",
            "company_library"
          ],
          "description": "실제 입력 자료의 출처 종류. 값: drive=Google Drive; pc=브라우저 PC; direct=직접 입력; recording=녹음; company_library=권한 있는 회사 라이브러리 버전"
        },
        "source_id": {
          "type": "string",
          "format": "uuid",
          "description": "자료 출처 식별자"
        },
        "external_id": {
          "type": "string",
          "description": "외부 파일·자원 식별자",
          "minLength": 1,
          "maxLength": 2048
        },
        "upload_id": {
          "type": "string",
          "format": "uuid",
          "description": "업로드 식별자"
        },
        "recording_id": {
          "type": "string",
          "format": "uuid",
          "description": "녹음 식별자"
        },
        "client_filename": {
          "type": "string",
          "description": "사용자가 제공한 파일명",
          "minLength": 1,
          "maxLength": 255,
          "pattern": "^[^\\x00-\\x1F\\x7F-\\x9F]+(?![\\s\\S])"
        },
        "company_document_version_id": {
          "type": "string",
          "format": "uuid",
          "description": "source_kind=company_library인 경우 명시 선택한 회사 문서 버전 ID"
        },
        "role_id": {
          "$ref": "#/components/schemas/Key",
          "description": "고정 양식 버전의 입력 역할 ID. 직접·라이브러리 선택 자료를 연결할 때 지정하며 서버가 역할과 허용 형식을 검증한다."
        },
        "classification": {
          "$ref": "#/components/schemas/ClassificationSummary"
        }
      },
      "additionalProperties": false,
      "required": [
        "source_kind"
      ],
      "description": "실제 선택 입력. Drive/PC는 등록 출처와 외부 파일 ID, 직접 입력은 파일명, 녹음은 녹음 ID 필수. 실패 전후 동일 입력 대상의 식별 정보를 유지한다.",
      "allOf": [
        {
          "if": {
            "properties": {
              "source_kind": {
                "enum": [
                  "drive",
                  "pc"
                ]
              }
            },
            "required": [
              "source_kind"
            ]
          },
          "then": {
            "required": [
              "source_id",
              "external_id"
            ]
          }
        },
        {
          "if": {
            "properties": {
              "source_kind": {
                "const": "direct"
              }
            },
            "required": [
              "source_kind"
            ]
          },
          "then": {
            "required": [
              "client_filename"
            ]
          }
        },
        {
          "if": {
            "properties": {
              "source_kind": {
                "const": "recording"
              }
            },
            "required": [
              "source_kind"
            ]
          },
          "then": {
            "required": [
              "recording_id"
            ]
          }
        },
        {
          "if": {
            "properties": {
              "source_kind": {
                "const": "company_library"
              }
            },
            "required": [
              "source_kind"
            ]
          },
          "then": {
            "required": [
              "company_document_version_id"
            ],
            "not": {
              "anyOf": [
                {
                  "required": [
                    "source_id"
                  ]
                },
                {
                  "required": [
                    "external_id"
                  ]
                },
                {
                  "required": [
                    "upload_id"
                  ]
                },
                {
                  "required": [
                    "recording_id"
                  ]
                }
              ]
            }
          }
        }
      ]
    },
    "InputRoleSelection": {
      "type": "object",
      "properties": {
        "role_id": {
          "$ref": "#/components/schemas/Key",
          "description": "고정 양식 버전에 정의된 대상 입력 역할 ID"
        },
        "input_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uuid"
          },
          "maxItems": 1,
          "uniqueItems": true,
          "description": "같은 Run의 입력 ID를 역할당 최대 하나 지정한다. 빈 목록은 역할 연결만 해제하며 자료를 삭제하거나 제외하지 않는다."
        },
        "expected_state_version": {
          "type": "integer",
          "format": "int64",
          "minimum": 1,
          "description": "요청자가 조회한 Run 상태 버전. 다른 입력 변경이 있으면 전체 교체를 거절한다."
        }
      },
      "additionalProperties": false,
      "required": [
        "role_id",
        "input_ids",
        "expected_state_version"
      ],
      "description": "새 자료를 만들지 않고 한 역할의 기존 입력 멤버십 전체를 교체한다."
    },
    "InputRoleSelectionResult": {
      "type": "object",
      "properties": {
        "role_id": {
          "$ref": "#/components/schemas/Key"
        },
        "selected_input_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uuid"
          },
          "maxItems": 1,
          "uniqueItems": true,
          "description": "교체 후 해당 역할에 연결된 입력 ID. 최대 하나."
        },
        "changed_inputs": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/InputItem"
          },
          "maxItems": 20,
          "description": "role_id가 변경되거나 해제된 기존 입력 자료. no-op이면 빈 목록."
        }
      },
      "additionalProperties": false,
      "required": [
        "role_id",
        "selected_input_ids",
        "changed_inputs"
      ],
      "description": "기존 입력 행에 적용한 역할 연결 교체 결과. 새 입력 행은 만들지 않는다."
    },
    "InputItem": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "실제 선택 입력 자료의 고유 ID."
        },
        "run_id": {
          "type": "string",
          "format": "uuid",
          "description": "작성 실행 식별자"
        },
        "source_kind": {
          "type": "string",
          "enum": [
            "drive",
            "pc",
            "direct",
            "recording",
            "company_library"
          ],
          "description": "실제 입력 자료의 출처 종류. 값: drive=Google Drive; pc=브라우저 PC; direct=직접 입력; recording=녹음; company_library=권한 있는 회사 라이브러리 버전"
        },
        "status": {
          "type": "string",
          "enum": [
            "selected",
            "acquiring",
            "valid",
            "failed",
            "excluded"
          ],
          "description": "실제 선택 자료의 확보 상태. 값: selected=실제 입력 대상으로 선택됨; acquiring=확보 중; valid=유효 입력 확보; failed=확보 실패 확정; excluded=사용자가 명시적으로 제외"
        },
        "classification": {
          "$ref": "#/components/schemas/ClassificationSummary"
        },
        "document_version_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "원본 문서 버전 식별자"
        },
        "company_document_version_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "사용자가 명시 선택한 회사 라이브러리 원본 버전."
            },
            {
              "type": "null"
            }
          ],
          "description": "사용자가 명시 선택한 회사 라이브러리 원본 버전."
        },
        "transcript_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "전사 식별자"
        },
        "error_code": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "실패 원인 식별 코드"
        },
        "source_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "선택 자료가 속한 등록 Drive/PC 출처 ID."
            },
            {
              "type": "null"
            }
          ],
          "description": "선택 자료가 속한 등록 Drive/PC 출처 ID."
        },
        "external_id": {
          "anyOf": [
            {
              "type": "string",
              "description": "외부 출처 내 실제 선택 파일의 식별자."
            },
            {
              "type": "null"
            }
          ],
          "description": "외부 출처 내 실제 선택 파일의 식별자."
        },
        "upload_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "직접 입력 또는 PC 확보의 업로드 예약 ID."
            },
            {
              "type": "null"
            }
          ],
          "description": "직접 입력 또는 PC 확보의 업로드 예약 ID."
        },
        "recording_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "선택 녹음의 식별자."
            },
            {
              "type": "null"
            }
          ],
          "description": "선택 녹음의 식별자."
        },
        "client_filename": {
          "anyOf": [
            {
              "type": "string",
              "description": "확보 실패 전후에 실제 입력을 식별하는 사용자 파일명."
            },
            {
              "type": "null"
            }
          ],
          "description": "확보 실패 전후에 실제 입력을 식별하는 사용자 파일명."
        },
        "excluded_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time",
              "description": "작성자가 해당 입력을 명시적으로 제외한 시각."
            },
            {
              "type": "null"
            }
          ],
          "description": "작성자가 해당 입력을 명시적으로 제외한 시각."
        },
        "excluded_by": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "해당 입력을 명시적으로 제외한 작성자의 ID."
            },
            {
              "type": "null"
            }
          ],
          "description": "해당 입력을 명시적으로 제외한 작성자의 ID."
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
          "description": "서버가 기록한 실제 확보 오류. error_code와 일치."
        },
        "role_id": {
          "$ref": "#/components/schemas/Key",
          "description": "고정 양식 버전에 대한 실제 입력 역할 ID. 검색 자동 연결 또는 사용자 선택으로 결정하며 AI가 임의 지정하지 않는다."
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "run_id",
        "source_kind",
        "status",
        "document_version_id",
        "company_document_version_id",
        "transcript_id",
        "error_code",
        "source_id",
        "external_id",
        "upload_id",
        "recording_id",
        "client_filename",
        "excluded_at",
        "excluded_by",
        "error",
        "classification"
      ],
      "description": "선택한 개별 자료의 실제 상태. 문서 본문 확보·추출 또는 녹음 전사 완료 시만 valid. 실패 자동 누락 금지."
    },
    "InputAction": {
      "type": "object",
      "properties": {
        "action": {
          "type": "string",
          "enum": [
            "retry",
            "exclude"
          ],
          "description": "조치. 값: retry=실패 단계 재시도; exclude=입력 제외"
        }
      },
      "additionalProperties": false,
      "required": [
        "action"
      ],
      "description": "자료 재확보·제외 조작"
    },
    "SelectionClosed": {
      "type": "object",
      "properties": {
        "excluded_input_ids": {
          "description": "현재 실행에서 제외할 유효하거나 실패한 입력 ID. 녹음 전용 목록과 합쳐 선택 완료와 같은 트랜잭션으로 저장한다.",
          "type": "array",
          "uniqueItems": true,
          "maxItems": 20,
          "items": {
            "type": "string",
            "format": "uuid"
          }
        },
        "excluded_recording_input_ids": {
          "description": "이번 선택에서 제외할 녹음 입력 ID 목록. 생략하면 기존 선택을 유지한다.",
          "type": "array",
          "uniqueItems": true,
          "maxItems": 20,
          "items": {
            "type": "string",
            "format": "uuid"
          }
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
        }
      },
      "additionalProperties": false,
      "required": [
        "input_modes"
      ],
      "description": "선택 범위 종료 또는 역할 보완 후 명시 완료. 자동 탐색이 끝나고 실제 대상 목록이 확정되어야 생성 가능. input_modes는 입력 방식을 선택하며 역할 정의 양식의 별도 필수 조건이 아니다. InputRole.required와 전체 유효 입력 최소 1개가 준비되면 자료가 없는 선택 방식 안내만으로 생성을 막지 않는다. 실제 선택된 녹음은 전사 완료가 필요하다. 선택 방식 0건은 범위 변경/자료 추가/방식 제외를 안내한다. 역할 없는 기존 양식은 비제외 전체 선택 입력 준비 조건을 유지한다. 역할 집합 PATCH가 선택 종료를 다시 열면 이 요청은 저장된 후보를 재사용하며, pending collection이 없으면 새 탐색을 예약하지 않는다. 생성 Job 등록 전 입력 변경은 잠금 아래 종료·확정을 무효화하고 다시 검증."
    },
    "Job": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "영속 실행 작업(Job)의 고유 ID."
        },
        "kind": {
          "type": "string",
          "description": "Worker가 실행할 업무 작업의 종류. ERD jobs의 kind와 일치한다."
        },
        "target_id": {
          "type": "string",
          "format": "uuid",
          "description": "Job 종류별 실제 처리 대상 ID. 자원 접근 권한으로 직접 사용할 수 없다."
        },
        "status": {
          "type": "string",
          "enum": [
            "pending",
            "running",
            "retry_wait",
            "blocked",
            "paused",
            "succeeded",
            "failed",
            "unknown",
            "cancelled"
          ],
          "description": "서버 Job 실행 상태. 값: pending=Worker 실행 대기; running=실행권 보유·처리 중; retry_wait=자동 재시도 대기; blocked=해결 대기; paused=일시 중단; succeeded=작업 성공 확정; failed=확정 실패; unknown=외부 결과 불명확; cancelled=취소됨"
        },
        "attempt_count": {
          "type": "integer",
          "format": "int32",
          "description": "현재 복구 주기 내 실행 시도 횟수"
        },
        "next_attempt_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 실행 시도 예정 시각"
        },
        "error_code": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "실패 원인 식별 코드"
        },
        "result_ref": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "Job 종류별 실제 결과 레코드의 UUID. 판정자 ID 자체가 아니다."
            },
            {
              "type": "null"
            }
          ],
          "description": "작업 종류에 맞는 실제 결과 레코드 UUID. 결과 자원이 없으면 null. 증빙 규칙 판정 결과도 가능하며 증빙 원본 파일 참조는 아니다."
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
          "description": "공통 오류(외부 효과 확실성 포함). error_code와 일치."
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "kind",
        "target_id",
        "status",
        "attempt_count",
        "next_attempt_at",
        "error_code",
        "result_ref",
        "error"
      ],
      "description": "서버 작업 상태"
    },
    "JobRef": {
      "type": "object",
      "properties": {
        "job_id": {
          "type": "string",
          "format": "uuid",
          "description": "서버 작업 식별자"
        },
        "status": {
          "type": "string",
          "enum": [
            "pending",
            "running",
            "retry_wait",
            "blocked",
            "paused",
            "succeeded",
            "failed",
            "unknown",
            "cancelled"
          ],
          "description": "서버 작업 식별 정보의 처리 상태. 값: pending=해당 대상 처리 대기; running=Worker 실행권 보유·처리 중; retry_wait=안전 재시도 시각 대기; blocked=해결 대기 또는 실행 차단; paused=일시 중단; succeeded=작업 성공 확정; failed=실패 확정; unknown=외부 처리 결과 불명확; cancelled=취소됨"
        }
      },
      "additionalProperties": false,
      "required": [
        "job_id",
        "status"
      ],
      "description": "서버 작업 식별 정보"
    },
    "UploadInput": {
      "type": "object",
      "properties": {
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
        "size_bytes": {
          "type": "integer",
          "format": "int64",
          "minimum": 0,
          "description": "파일 크기(바이트)"
        },
        "sha256": {
          "type": "string",
          "pattern": "^[0-9a-f]{64}$",
          "description": "파일 바이트의 SHA-256 해시"
        },
        "filename": {
          "type": "string",
          "description": "파일명",
          "minLength": 1,
          "maxLength": 255,
          "pattern": "^[^\\x00-\\x1F\\x7F-\\x9F]+(?![\\s\\S])"
        },
        "media_type": {
          "type": "string",
          "description": "매체 유형"
        },
        "target_id": {
          "type": "string",
          "format": "uuid",
          "description": "독립 증빙 판정자 식별자"
        },
        "run_id": {
          "type": "string",
          "format": "uuid",
          "description": "입력 대상 작성 실행"
        },
        "input_id": {
          "type": "string",
          "format": "uuid",
          "description": "선택 입력 자료"
        },
        "owner": {
          "$ref": "#/components/schemas/OwnerRef"
        }
      },
      "additionalProperties": false,
      "required": [
        "purpose",
        "size_bytes",
        "filename",
        "media_type"
      ],
      "description": "업로드 예약 입력. target_id는 목적별 복구 또는 PC 명령 대상과 연결한다. input은 run_id/input_id 필수. 증빙 업로드 금지. 목적·대상 권한을 확인하고 원본을 만들기 전 용량을 예약한다.",
      "allOf": [
        {
          "if": {
            "properties": {
              "purpose": {
                "const": "input"
              }
            },
            "required": [
              "purpose"
            ]
          },
          "then": {
            "required": [
              "run_id",
              "input_id"
            ]
          }
        },
        {
          "if": {
            "properties": {
              "purpose": {
                "const": "pc_result"
              }
            },
            "required": [
              "purpose"
            ]
          },
          "then": {
            "required": [
              "target_id"
            ]
          }
        }
      ]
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
    "FileRef": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "논리적 파일 참조의 고유 ID."
        },
        "filename": {
          "type": "string",
          "description": "파일명"
        },
        "size_bytes": {
          "type": "integer",
          "format": "int64",
          "description": "파일 크기(바이트)"
        },
        "sha256": {
          "type": "string",
          "pattern": "^[0-9a-f]{64}$",
          "description": "파일 바이트의 SHA-256 해시"
        },
        "media_type": {
          "type": "string",
          "description": "매체 유형"
        },
        "expires_at": {
          "type": "string",
          "format": "date-time",
          "description": "해당 기록의 만료 시각"
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "filename",
        "size_bytes",
        "sha256",
        "media_type",
        "expires_at"
      ],
      "description": "논리적 파일 참조"
    },
    "Document": {
      "type": "object",
      "properties": {
        "classification": {
          "$ref": "#/components/schemas/ClassificationSummary"
        },
        "change_impacts": {
          "type": "array",
          "description": "최신 원본과 다른 버전을 실제 사용한 소유 보고서 및 항목",
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": [
              "report_id",
              "revision_id",
              "section_ids",
              "followup_keys",
              "used_version_ids",
              "latest_version_id"
            ],
            "properties": {
              "report_id": {
                "type": "string",
                "format": "uuid"
              },
              "revision_id": {
                "type": "string",
                "format": "uuid"
              },
              "section_ids": {
                "type": "array",
                "items": {
                  "type": "string"
                }
              },
              "followup_keys": {
                "type": "array",
                "items": {
                  "type": "string"
                }
              },
              "used_version_ids": {
                "type": "array",
                "items": {
                  "type": "string",
                  "format": "uuid"
                }
              },
              "latest_version_id": {
                "type": "string",
                "format": "uuid"
              }
            }
          }
        },
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "원본 문서의 고유 ID."
        },
        "title": {
          "type": "string",
          "description": "실제 제목"
        },
        "latest_version_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "최신 원본 버전 식별자"
        },
        "tracked": {
          "type": "boolean",
          "description": "변경 감지 대상 지정 여부"
        },
        "tracking_reason": {
          "anyOf": [
            {
              "type": "string",
              "enum": [
                "pc_offline",
                "permission_required",
                "integration_disconnected",
                "cannot_verify"
              ]
            },
            {
              "type": "null"
            }
          ],
          "readOnly": true,
          "description": "현재 확인된 추적 제한 사유. PC 미접속, 원본 권한 부족, 연동 해제, 그 밖의 검사 실패·결과 미확정을 구분한다. 제한이 없거나 추적이 꺼졌거나 공유받은 문서이면 null."
        },
        "last_successful_check_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time"
            },
            {
              "type": "null"
            }
          ],
          "readOnly": true,
          "description": "서버가 이 원본의 변경 여부를 마지막으로 확인한 UTC 시각. 같은 내용도 성공하면 갱신한다. 실패·결과 미확정·미접속이면 이전 값을 유지한다. 성공 기록이 없거나 공유받은 문서이면 null."
        },
        "source_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "자료 출처 식별자"
        },
        "copy_to_company_allowed": {
          "type": "boolean",
          "description": "요청자가 소유한 직접 입력 문서의 유효한 최신 버전을 회사 사본의 원본으로 선택할 수 있는지 표시한다. 명시적 true일 때만 선택하며, 복제 요청 시 서버가 대상 회사 권한과 보존 상태를 다시 확인한다."
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "title",
        "latest_version_id",
        "tracked",
        "tracking_reason",
        "last_successful_check_at",
        "source_id",
        "classification"
      ],
      "description": "원본 문서"
    },
    "DocumentVersion": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "원본 버전의 고유 ID."
        },
        "document_id": {
          "type": "string",
          "format": "uuid",
          "description": "원본 문서 식별자"
        },
        "version_no": {
          "type": "integer",
          "format": "int32",
          "description": "내부 정식 버전 번호"
        },
        "file": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/FileRef",
              "description": "파일"
            },
            {
              "type": "null"
            }
          ],
          "description": "유효 원본 버전 이력의 파일 참조. 파일 자체가 삭제·만료 또는 권한 회수되어 접근할 수 없으면 null. 복원·다운로드는 실제 유효 참조가 있어야 한다."
        },
        "parent_version_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "이전(부모) 원본 버전 식별자"
        },
        "expires_at": {
          "type": "string",
          "format": "date-time",
          "description": "해당 기록의 만료 시각"
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "document_id",
        "version_no",
        "file",
        "parent_version_id",
        "expires_at"
      ],
      "description": "원본 버전"
    },
    "TrackInput": {
      "type": "object",
      "properties": {
        "tracked": {
          "type": "boolean",
          "description": "변경 감지 대상 지정 여부"
        }
      },
      "additionalProperties": false,
      "required": [
        "tracked"
      ],
      "description": "중요 원본 추적 설정"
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
    "RestoreInput": {
      "type": "object",
      "properties": {
        "source_version_id": {
          "type": "string",
          "format": "uuid",
          "description": "원본 자료 버전 식별자"
        },
        "expected_latest_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "요청자가 알고 있는 최신 버전 식별자"
        }
      },
      "additionalProperties": false,
      "required": [
        "source_version_id",
        "expected_latest_id"
      ],
      "description": "과거 버전 내부 복원 입력"
    },
    "RecordingInput": {
      "type": "object",
      "properties": {
        "initial_classification": {
          "type": "string",
          "enum": [
            "L1",
            "L2",
            "L3"
          ],
          "description": "사용자가 녹음 시작 전에 지정하는 최초 기밀 등급. 전사 결과는 녹음 등급과 모든 제한을 상속한다."
        },
        "device_id": {
          "type": "string",
          "format": "uuid",
          "description": "기기 식별자"
        },
        "mode": {
          "type": "string",
          "enum": [
            "personal",
            "meeting"
          ],
          "description": "방식. 값: personal=개인 녹음; meeting=회의 녹음"
        },
        "codec": {
          "type": "string",
          "description": "음성 인코딩 방식"
        },
        "container": {
          "type": "string",
          "description": "파일 컨테이너 형식"
        }
      },
      "additionalProperties": false,
      "required": [
        "initial_classification",
        "device_id",
        "mode",
        "codec",
        "container"
      ],
      "description": "녹음 시작 입력"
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
    "FinishRecording": {
      "type": "object",
      "properties": {
        "expected_chunk_count": {
          "type": "integer",
          "format": "int32",
          "minimum": 0,
          "description": "예상 녹음 조각 개수"
        },
        "duration_ms": {
          "type": "integer",
          "format": "int64",
          "minimum": 0,
          "maximum": 7200000,
          "description": "지속 시간(밀리초)"
        }
      },
      "additionalProperties": false,
      "required": [
        "expected_chunk_count",
        "duration_ms"
      ],
      "description": "녹음 종료 입력"
    },
    "Transcript": {
      "type": "object",
      "properties": {
        "classification": {
          "$ref": "#/components/schemas/ClassificationSummary"
        },
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "읽기 전용 전사 결과의 고유 ID."
        },
        "status": {
          "type": "string",
          "enum": [
            "pending",
            "processing",
            "ready",
            "failed"
          ],
          "description": "읽기 전용 전사 결과의 처리 상태. 값: pending=해당 대상 처리 대기; processing=전사 처리 중; ready=읽기 전용 전사 결과 확보; failed=실패 확정"
        },
        "raw_text": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "읽기 전용 전사 원문"
        },
        "corrected_text": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "읽기 전용 자동 보정 전사"
        },
        "segments": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/TranscriptSegment"
          },
          "description": "발화 시간 구간 목록"
        },
        "dictionary_version_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "팀 단어집 버전 식별자"
        }
      },
      "additionalProperties": false,
      "required": [
        "classification",
        "id",
        "status",
        "raw_text",
        "corrected_text",
        "segments",
        "dictionary_version_id"
      ],
      "description": "읽기 전용 전사 결과"
    },
    "TranscriptSegment": {
      "type": "object",
      "properties": {
        "start_ms": {
          "type": "integer",
          "format": "int64",
          "description": "녹음 시작 기준 발화 시작 시점(밀리초)"
        },
        "end_ms": {
          "type": "integer",
          "format": "int64",
          "description": "녹음 시작 기준 발화 종료 시점(밀리초)"
        },
        "raw_text": {
          "type": "string",
          "description": "읽기 전용 전사 원문"
        },
        "corrected_text": {
          "type": "string",
          "description": "읽기 전용 자동 보정 전사"
        }
      },
      "additionalProperties": false,
      "required": [
        "start_ms",
        "end_ms",
        "raw_text",
        "corrected_text"
      ],
      "description": "발화 시간 구간의 전사"
    },
    "PcCommand": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "PC 파일 조작 요청의 고유 ID."
        },
        "job_id": {
          "type": "string",
          "format": "uuid",
          "description": "서버 작업 식별자"
        },
        "source_id": {
          "type": "string",
          "format": "uuid",
          "description": "자료 출처 식별자"
        },
        "action": {
          "type": "string",
          "enum": [
            "list",
            "read",
            "check",
            "write"
          ],
          "description": "조치. 값: list=파일 목록 조회; read=파일 읽기; check=파일 확인 조작; write=파일 쓰기"
        },
        "status": {
          "type": "string",
          "enum": [
            "pending",
            "claimed",
            "succeeded",
            "failed",
            "unknown",
            "expired",
            "cancelled"
          ],
          "description": "PC 파일 조작 요청의 처리 상태. 값: pending=PC 브라우저 조작 대기; claimed=PC 조작 실행권 획득; succeeded=작업 성공 확정; failed=실패 확정; unknown=외부 처리 결과 불명확; expired=기한 만료; cancelled=취소됨"
        },
        "target": {
          "type": "object",
          "additionalProperties": true,
          "description": "조작·처리 대상 정보"
        },
        "claim_until": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time"
            },
            {
              "type": "null"
            }
          ],
          "description": "PC 조작 실행권 만료 시각"
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "job_id",
        "source_id",
        "action",
        "status",
        "target",
        "claim_until"
      ],
      "description": "PC 파일 조작 요청"
    },
    "PcClaim": {
      "type": "object",
      "properties": {
        "device_id": {
          "type": "string",
          "format": "uuid",
          "description": "기기 식별자"
        }
      },
      "additionalProperties": false,
      "required": [
        "device_id"
      ],
      "description": "PC 조작 실행권 요청"
    },
    "PcClaimResult": {
      "type": "object",
      "properties": {
        "command": {
          "$ref": "#/components/schemas/PcCommand",
          "description": "조작 요청"
        },
        "claim_token": {
          "type": "string",
          "description": "브라우저 PC 조작 실행권 증명 토큰"
        }
      },
      "additionalProperties": false,
      "required": [
        "command",
        "claim_token"
      ],
      "description": "PC 조작 실행권 획득 결과"
    },
    "PcResult": {
      "type": "object",
      "properties": {
        "device_id": {
          "type": "string",
          "format": "uuid",
          "description": "기기 식별자"
        },
        "claim_token": {
          "type": "string",
          "description": "브라우저 PC 조작 실행권 증명 토큰"
        },
        "outcome": {
          "type": "string",
          "enum": [
            "succeeded",
            "failed",
            "unknown"
          ],
          "description": "처리 결과. 값: succeeded=작업 성공 확정; failed=실패 확정; unknown=외부 처리 결과 불명확"
        },
        "error_code": {
          "type": "string",
          "description": "실패 원인 식별 코드"
        },
        "files": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/PcFile"
          },
          "description": "파일 목록"
        },
        "upload_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uuid"
          },
          "description": "업로드 식별자 목록"
        }
      },
      "additionalProperties": false,
      "required": [
        "device_id",
        "claim_token",
        "outcome"
      ],
      "description": "PC 조작 처리 결과. 인증된 활성 기기에서 수행한 실제 결과. files의 외부 파일 식별자/해시, 필요한 upload_ids를 함께 전달한다. 권한 거절이나 결과 불명확을 성공으로 반환하지 않는다."
    },
    "PcFile": {
      "type": "object",
      "properties": {
        "relative_locator": {
          "type": "string",
          "description": "기기에 등록한 폴더 기준 상대 위치"
        },
        "filename": {
          "type": "string",
          "description": "파일명"
        },
        "size_bytes": {
          "type": "integer",
          "format": "int64",
          "description": "파일 크기(바이트)"
        },
        "modified_at": {
          "type": "string",
          "format": "date-time",
          "description": "변경 시각"
        },
        "sha256": {
          "type": "string",
          "pattern": "^[0-9a-f]{64}$",
          "description": "파일 바이트의 SHA-256 해시"
        },
        "external_id": {
          "type": "string",
          "description": "외부 파일·자원 식별자"
        }
      },
      "additionalProperties": false,
      "required": [
        "relative_locator",
        "filename",
        "size_bytes",
        "modified_at"
      ],
      "description": "PC 파일 정보. 기기 내 권한 폴더에 상대적인 참조. 절대 경로 금지."
    },
    "SourceRef": {
      "type": "object",
      "properties": {
        "kind": {
          "type": "string",
          "enum": [
            "document",
            "transcript"
          ],
          "description": "보고서 근거 참조에서 구분하는 종류. 값: document=원본 문서; transcript=읽기 전용 전사"
        },
        "version_id": {
          "type": "string",
          "format": "uuid",
          "description": "버전 식별자"
        },
        "extraction_version": {
          "type": "string",
          "description": "본문 추출 결과의 버전"
        },
        "locator": {
          "type": "string",
          "minLength": 1,
          "maxLength": 2048,
          "description": "원문 내부 페이지·문단·표 셀·발화 시간 위치. Drive/PC 저장 경로 아님."
        }
      },
      "additionalProperties": false,
      "required": [
        "kind",
        "version_id",
        "locator"
      ],
      "description": "보고서 근거 참조"
    },
    "ReportSection": {
      "type": "object",
      "properties": {
        "tables": {
          "type": "array",
          "maxItems": 20,
          "description": "보고서 항목에 포함되는 구조화 표 (항목 공개 범위를 따름)",
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": [
              "headers",
              "rows"
            ],
            "properties": {
              "headers": {
                "type": "array",
                "minItems": 1,
                "maxItems": 12,
                "items": {
                  "type": "string",
                  "maxLength": 2000
                }
              },
              "rows": {
                "type": "array",
                "maxItems": 500,
                "items": {
                  "type": "array",
                  "minItems": 1,
                  "maxItems": 12,
                  "items": {
                    "type": "string",
                    "maxLength": 10000
                  }
                }
              }
            }
          }
        },
        "id": {
          "type": "string",
          "description": "보고서 항목의 고유 ID."
        },
        "order": {
          "type": "integer",
          "format": "int32",
          "description": "순서"
        },
        "title": {
          "type": "string",
          "description": "실제 제목"
        },
        "text": {
          "type": "string",
          "description": "텍스트"
        },
        "source_refs": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/SourceRef"
          },
          "description": "원본 문서·전사 등 근거 참조 목록"
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "order",
        "title",
        "text",
        "source_refs"
      ],
      "description": "보고서 항목"
    },
    "Followup": {
      "type": "object",
      "properties": {
        "action_key": {
          "type": "string",
          "description": "승인 보고서에 고정한 후속 조치 식별 키"
        },
        "description": {
          "type": "string",
          "description": "설명"
        },
        "assignee_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "실제 확정된 가입 담당자 ID"
            },
            {
              "type": "null"
            }
          ],
          "description": "작성자가 선택하고 서버가 확인. 미확정은 null. AI는 임의 UUID를 만들지 않음."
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
        "conditions": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/EvidenceCondition"
            },
            {
              "type": "null"
            }
          ],
          "description": "확정 증빙 조건. 미확정은 null."
        },
        "judge_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "독립 증빙 판정자 식별자"
            },
            {
              "type": "null"
            }
          ],
          "description": "독립 증빙 판정자 식별자"
        },
        "assignee_candidates": {
          "type": "array",
          "items": {
            "type": "string",
            "maxLength": 200,
            "description": "원문에서 추출한 이름 후보"
          },
          "maxItems": 20,
          "description": "미확정 이름 후보"
        },
        "deadline_candidate": {
          "anyOf": [
            {
              "type": "string",
              "maxLength": 300,
              "description": "AI가 제안한 기한 후보. 확정 기한이 아니다."
            },
            {
              "type": "null"
            }
          ],
          "description": "AI가 제안한 기한 후보. 확정 기한이 아니다."
        },
        "condition_candidate": {
          "anyOf": [
            {
              "type": "string",
              "maxLength": 2000,
              "description": "AI가 제안한 증빙 조건 후보. 승인 전 확정 조건과 구분한다."
            },
            {
              "type": "null"
            }
          ],
          "description": "AI가 제안한 증빙 조건 후보. 승인 전 확정 조건과 구분한다."
        },
        "source_refs": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/SourceRef"
          },
          "maxItems": 100,
          "description": "후속 업무 후보의 원문 근거"
        }
      },
      "additionalProperties": false,
      "required": [
        "action_key",
        "description",
        "assignee_id",
        "deadline_at",
        "conditions",
        "judge_id"
      ],
      "description": "초안·편집용 후속 업무. 미확정 값은 null과 후보/근거로 표현. 승인 전 실제 가입 담당자, 필수 기한·조건, 판정자 조건과 권한을 서버에서 확정한다."
    },
    "DeliveryConfig": {
      "type": "object",
      "properties": {
        "recipients": {
          "type": "array",
          "maxItems": 50,
          "items": {
            "$ref": "#/components/schemas/RecipientInput"
          },
          "description": "수신 대상 목록"
        },
        "attachment_ref_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uuid"
          },
          "description": "전달 대상 첨부 파일 참조 식별자 목록"
        },
        "output_format": {
          "type": "string",
          "enum": [
            "pdf"
          ],
          "description": "보고서 출력 형식(현재 PDF). 값: pdf=PDF 파일"
        },
        "output_source_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uuid"
          },
          "description": "외부 저장에 사용하는 위치 식별자 목록"
        }
      },
      "additionalProperties": false,
      "required": [
        "recipients",
        "attachment_ref_ids",
        "output_format",
        "output_source_ids"
      ],
      "description": "전달 및 저장 구성"
    },
    "Revision": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "보고서 정식 버전의 고유 ID."
        },
        "report_id": {
          "type": "string",
          "format": "uuid",
          "description": "보고서 식별자"
        },
        "version_no": {
          "type": "integer",
          "format": "int32",
          "description": "내부 정식 버전 번호"
        },
        "display_label": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "사용자에게 표시하는 버전 표기"
        },
        "title": {
          "type": "string",
          "description": "실제 제목"
        },
        "body": {
          "oneOf": [
            {
              "$ref": "#/components/schemas/LegacyReportBody"
            },
            {
              "$ref": "#/components/schemas/TemplateDataV2"
            },
            {
              "type": "null"
            }
          ]
        },
        "delivery_config": {
          "$ref": "#/components/schemas/DeliveryConfig",
          "description": "수신·참조·첨부·출력·저장 구성"
        },
        "parent_revision_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "이전(부모) 정식 버전 식별자"
        },
        "expires_at": {
          "type": "string",
          "format": "date-time",
          "description": "해당 기록의 만료 시각"
        },
        "actor_scope": {
          "$ref": "#/components/schemas/ActorScope"
        },
        "template_id": {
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
        "completion_policy": {
          "$ref": "#/components/schemas/CompletionPolicy"
        },
        "access_mode": {
          "type": "string",
          "enum": [
            "editor",
            "projected"
          ]
        },
        "document": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/BoundDocument"
            },
            {
              "type": "null"
            }
          ]
        },
        "recalculation_blocked_reason": {
          "type": "string",
          "enum": [
            "source_unavailable"
          ],
          "description": "본인 또는 회사 담당자가 조회할 때, 생성에 사용한 원본 중 하나 이상이 만료·삭제되어 같은 입력으로 재계산할 수 없으면 표시한다. 승인 파일과 기존 버전의 내용에는 영향을 주지 않는다. 미확인 또는 해당 없음이면 생략한다."
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "report_id",
        "version_no",
        "display_label",
        "title",
        "body",
        "delivery_config",
        "parent_revision_id",
        "expires_at"
      ],
      "description": "보고서 정식 버전",
      "allOf": [
        {
          "if": {
            "properties": {
              "access_mode": {
                "const": "projected"
              }
            },
            "required": [
              "access_mode"
            ]
          },
          "then": {
            "properties": {
              "body": {
                "type": "null"
              }
            },
            "required": [
              "document"
            ]
          }
        },
        {
          "if": {
            "properties": {
              "body": {
                "type": "object",
                "required": [
                  "body_format"
                ],
                "properties": {
                  "body_format": {
                    "const": "template_data_v2"
                  }
                }
              }
            },
            "required": [
              "body"
            ]
          },
          "then": {
            "required": [
              "actor_scope",
              "template_id",
              "completion_policy",
              "access_mode",
              "document"
            ],
            "properties": {
              "access_mode": {
                "const": "editor"
              },
              "document": {
                "$ref": "#/components/schemas/BoundDocument"
              }
            }
          }
        },
        {
          "if": {
            "properties": {
              "body": {
                "type": "null"
              }
            },
            "required": [
              "body"
            ]
          },
          "then": {
            "required": [
              "access_mode",
              "document"
            ],
            "properties": {
              "access_mode": {
                "const": "projected"
              },
              "document": {
                "$ref": "#/components/schemas/BoundDocument"
              }
            }
          }
        }
      ]
    },
    "Report": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "보고서 정보의 고유 ID."
        },
        "workflow_id": {
          "type": "string",
          "format": "uuid",
          "description": "업무 식별자"
        },
        "latest_revision_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "최신 유효 정식 버전 식별자"
        },
        "current_revision": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/Revision"
            },
            {
              "type": "null"
            }
          ],
          "description": "현재 최신 정식 버전 정보"
        },
        "state_version": {
          "type": "integer",
          "format": "int64",
          "description": "사용자에게 보이는 확정 상태 변경 번호"
        },
        "reviewer_assignment": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/ReviewerAssignment"
            },
            {
              "type": "null"
            }
          ],
          "description": "업무별 독립 보고서 검토자 배정"
        },
        "classification": {
          "$ref": "#/components/schemas/ClassificationSummary"
        },
        "recipient_nicknames": {
          "description": "작성 권한 범위에 속하는 현재 전달 대상만 제공하는 표시용 정보입니다.",
          "type": "array",
          "items": {
            "type": "object",
            "required": [
              "email",
              "nickname"
            ],
            "properties": {
              "email": {
                "type": "string",
                "format": "email"
              },
              "nickname": {
                "type": "string"
              }
            },
            "additionalProperties": false
          }
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "workflow_id",
        "latest_revision_id",
        "current_revision",
        "state_version",
        "reviewer_assignment",
        "classification"
      ],
      "description": "보고서 정보"
    },
    "EditStart": {
      "type": "object",
      "properties": {
        "expected_revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "요청자가 알고 있는 정식 버전 식별자"
        },
        "observed_review_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "작성자가 마지막으로 확인한 검토 요청 식별자"
        },
        "observed_approval_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "작성자가 마지막으로 확인한 승인 식별자"
        }
      },
      "additionalProperties": false,
      "required": [
        "expected_revision_id",
        "observed_review_id",
        "observed_approval_id"
      ],
      "description": "편집 시작 요청"
    },
    "EditSession": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "편집 상태 및 임시 저장본의 고유 ID."
        },
        "report_id": {
          "type": "string",
          "format": "uuid",
          "description": "보고서 식별자"
        },
        "base_revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "편집의 기준 정식 버전 식별자"
        },
        "status": {
          "type": "string",
          "enum": [
            "editing",
            "awaiting_choice",
            "waiting_slot",
            "committed",
            "cancelled",
            "expired"
          ],
          "description": "편집 상태 및 임시 저장본의 처리 상태. 값: editing=편집 중; awaiting_choice=승인 선행 후 작성자 선택 대기; waiting_slot=활성 업무 슬롯 확보 대기; committed=정식 확정; cancelled=취소됨; expired=기한 만료"
        },
        "draft_version": {
          "type": "integer",
          "format": "int64",
          "description": "미확정 편집 내용의 변경 번호"
        },
        "dirty": {
          "type": "boolean",
          "description": "서버가 확인한 미확정 변경 존재 여부"
        },
        "heartbeat_expires_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time"
            },
            {
              "type": "null"
            }
          ],
          "description": "편집 중 신호 만료 시각"
        },
        "approval_conflict_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "편집보다 먼저 확정된 승인 식별자"
        },
        "draft": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/EditDraft"
            },
            {
              "type": "null"
            }
          ],
          "description": "임시 편집 내용"
        },
        "document": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/BoundDocument"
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
        "report_id",
        "base_revision_id",
        "status",
        "draft_version",
        "dirty",
        "heartbeat_expires_at",
        "approval_conflict_id",
        "draft"
      ],
      "description": "편집 상태 및 임시 저장본"
    },
    "EditDraft": {
      "oneOf": [
        {
          "$ref": "#/components/schemas/LegacyEditDraft"
        },
        {
          "$ref": "#/components/schemas/EditDraftV2"
        }
      ]
    },
    "DraftInput": {
      "type": "object",
      "properties": {
        "expected_revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "요청자가 알고 있는 정식 버전 식별자"
        },
        "expected_draft_version": {
          "type": "integer",
          "format": "int64",
          "description": "요청자가 알고 있는 편집 내용 변경 번호"
        },
        "draft": {
          "$ref": "#/components/schemas/EditDraft",
          "description": "임시 편집 내용"
        }
      },
      "additionalProperties": false,
      "required": [
        "expected_revision_id",
        "expected_draft_version",
        "draft"
      ],
      "description": "임시 편집 내용 저장 요청"
    },
    "DraftCommit": {
      "type": "object",
      "properties": {
        "expected_revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "요청자가 알고 있는 정식 버전 식별자"
        },
        "expected_draft_version": {
          "type": "integer",
          "format": "int64",
          "description": "요청자가 알고 있는 편집 내용 변경 번호"
        }
      },
      "additionalProperties": false,
      "required": [
        "expected_revision_id",
        "expected_draft_version"
      ],
      "description": "정식 버전 확정 요청"
    },
    "EditChoice": {
      "type": "object",
      "properties": {
        "choice": {
          "type": "string",
          "enum": [
            "continue",
            "stop"
          ],
          "description": "선택. 값: continue=계속 작성; stop=해당 수정만 종료"
        },
        "expected_draft_version": {
          "type": "integer",
          "format": "int64",
          "description": "요청자가 알고 있는 편집 내용 변경 번호"
        }
      },
      "additionalProperties": false,
      "required": [
        "choice",
        "expected_draft_version"
      ],
      "description": "승인 선행 후 작성자 선택"
    },
    "EditHeartbeat": {
      "type": "object",
      "properties": {
        "expected_revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "요청자가 알고 있는 정식 버전 식별자"
        },
        "expected_draft_version": {
          "type": "integer",
          "format": "int64",
          "description": "요청자가 알고 있는 편집 내용 변경 번호"
        }
      },
      "additionalProperties": false,
      "required": [
        "expected_revision_id",
        "expected_draft_version"
      ],
      "description": "편집 중 신호 갱신 요청"
    },
    "CheckInput": {
      "type": "object",
      "properties": {
        "revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "정식 보고서 버전 식별자"
        },
        "edit_session_id": {
          "type": "string",
          "format": "uuid",
          "description": "편집 세션 식별자"
        },
        "expected_draft_version": {
          "type": "integer",
          "format": "int64",
          "description": "요청자가 알고 있는 편집 내용 변경 번호"
        },
        "section_ids": {
          "type": "array",
          "items": {
            "type": "string"
          },
          "description": "legacy section IDs or v2 stable semantic block IDs. Server resolves authorized data."
        }
      },
      "additionalProperties": false,
      "required": [
        "revision_id",
        "section_ids"
      ],
      "description": "보고서 검수 요청"
    },
    "ReportCheck": {
      "type": "object",
      "properties": {
        "edit_session_id": {
          "type": "string",
          "format": "uuid"
        },
        "draft_version": {
          "type": "integer",
          "minimum": 0
        },
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "AI 보고서 검수 결과의 고유 ID."
        },
        "revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "정식 보고서 버전 식별자"
        },
        "kind": {
          "type": "string",
          "enum": [
            "initial",
            "recheck"
          ],
          "description": "검수 작업 구분. 값: initial=최초 AI 검수; recheck=수정 후 AI 재검수"
        },
        "status": {
          "type": "string",
          "enum": [
            "pending",
            "running",
            "succeeded",
            "failed",
            "paused",
            "cancelled"
          ],
          "description": "AI 보고서 검수 결과의 처리 상태. 값: pending=AI 검수 대기; running=Worker 실행권 보유·처리 중; succeeded=작업 성공 확정; failed=실패 확정; paused=일시 중단; cancelled=취소됨"
        },
        "findings": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Finding"
          },
          "description": "검수 후보와 근거"
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "revision_id",
        "kind",
        "status",
        "findings"
      ],
      "description": "AI 보고서 검수 결과"
    },
    "Finding": {
      "type": "object",
      "properties": {
        "section_id": {
          "type": "string",
          "description": "legacy section ID or v2 semantic block ID (stable across row order changes)."
        },
        "kind": {
          "type": "string",
          "enum": [
            "duplicate",
            "missing",
            "contradiction",
            "uncertain",
            "link_warning",
            "instruction_warning",
            "sensitive_warning"
          ],
          "description": "AI 검수 후보와 서버 안전 경고 종류. 값: duplicate=중복 후보; missing=AI 누락 후보; contradiction=모순 후보; uncertain=AI 불확실 정보 후보; link_warning=원문 근거 또는 허용 정책 확인이 필요한 외부 링크; instruction_warning=원문 AI 지시 인용; sensitive_warning=보호가 필요할 수 있는 정보(확신도 낮은 후보, 마스킹된 자리, 검사 전 버전에 남은 값)"
        },
        "message": {
          "type": "string",
          "description": "안전하게 표시할 메시지"
        },
        "source_refs": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/SourceRef"
          },
          "description": "원본 문서·전사 등 근거 참조 목록"
        },
        "field_id": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/Key"
            },
            {
              "type": "null"
            }
          ]
        },
        "row_id": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/Key"
            },
            {
              "type": "null"
            }
          ]
        },
        "column_id": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/Key"
            },
            {
              "type": "null"
            }
          ]
        }
      },
      "additionalProperties": false,
      "required": [
        "section_id",
        "kind",
        "message",
        "source_refs"
      ],
      "description": "AI 검수 후보 또는 서버 안전 경고와 근거"
    },
    "ReviewerInput": {
      "type": "object",
      "properties": {
        "reviewer_id": {
          "type": "string",
          "format": "uuid",
          "description": "업무별 독립 보고서 검토자 식별자"
        },
        "expected_revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "요청자가 알고 있는 정식 버전 식별자"
        }
      },
      "additionalProperties": false,
      "required": [
        "reviewer_id",
        "expected_revision_id"
      ],
      "description": "독립 검토자 배정 요청"
    },
    "ReviewCreate": {
      "type": "object",
      "properties": {
        "expected_revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "요청자가 알고 있는 정식 버전 식별자"
        },
        "output_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uuid"
          },
          "description": "출력 식별자 목록",
          "minItems": 1,
          "uniqueItems": true
        }
      },
      "additionalProperties": false,
      "required": [
        "expected_revision_id",
        "output_ids"
      ],
      "description": "실제 준비된 동일 Revision의 출력 ID 및 구성 고정. 서버 계산 해시를 저장. 승인 시 새 PDF 교체 금지."
    },
    "ReviewDetail": {
      "type": "object",
      "properties": {
        "review": {
          "$ref": "#/components/schemas/ReviewSummary",
          "description": "검토"
        },
        "revision": {
          "$ref": "#/components/schemas/Revision",
          "description": "정식 버전"
        },
        "findings": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Finding"
          },
          "description": "검수 후보와 현재 정식 버전에 대해 계산한 서버 안전 경고. 안전 경고는 AI 검수 작업 성공 여부와 무관하게 제공한다."
        },
        "permitted_attachments": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/FileRef"
          },
          "description": "현재 사용자에게 열람을 허용한 첨부 목록"
        },
        "outputs": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Output"
          },
          "description": "출력 파일 목록"
        },
        "can_approve": {
          "type": "boolean",
          "description": "현재 승인 가능 여부"
        },
        "can_reject": {
          "type": "boolean",
          "description": "현재 반려 가능 여부"
        },
        "blocking_codes": {
          "type": "array",
          "items": {
            "type": "string"
          },
          "description": "승인을 막는 원인 코드 목록"
        },
        "sensitive_warning_acknowledgement": {
          "$ref": "#/components/schemas/SensitiveWarningAcknowledgement",
          "description": "현재 Revision의 안전한 WARN 요약, 확인 상태 및 호출자별 확인 가능 여부"
        }
      },
      "additionalProperties": false,
      "required": [
        "review",
        "revision",
        "findings",
        "permitted_attachments",
        "outputs",
        "can_approve",
        "can_reject",
        "blocking_codes",
        "sensitive_warning_acknowledgement"
      ],
      "description": "배정된 검토 상세. findings와 안전 WARN 요약은 현재 정식 버전을 기준으로 계산하며 원문 값·발췌·민감 문맥은 반환하지 않는다."
    },
    "SensitiveWarningAcknowledgement": {
      "type": "object",
      "properties": {
        "status": {
          "type": "string",
          "enum": [
            "not_required",
            "required",
            "acknowledged"
          ],
          "description": "현재 WARN 확인 상태. 값: not_required=현재 WARN 없음; required=현재 WARN 확인 필요·유효 확인 없음; acknowledged=현재 배정·Revision·경고 집합과 일치하는 확인 존재"
        },
        "can_acknowledge": {
          "type": "boolean",
          "description": "상태가 required이고 호출자가 활성 배정 검토자이며 현재 열람 권한·첫 전달 전 상태·BLOCK 부재가 유효할 때만 true인 서버 계산 권한. not_required·acknowledged에서는 false."
        },
        "revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "확인 대상 정식 Revision"
        },
        "warning_set_digest": {
          "anyOf": [
            {
              "type": "string",
              "pattern": "^[0-9a-f]{64}$"
            },
            {
              "type": "null"
            }
          ],
          "description": "경고 종류·건수와 rule_version의 서버 계산 해시. WARN이 없으면 null."
        },
        "warning_summary": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/SensitiveWarningCount"
          },
          "description": "사전 정의된 안전 경고 종류와 건수만 포함. 원문 값·발췌·메시지·source reference·민감 문맥 제외."
        },
        "rule_version": {
          "type": "string",
          "description": "현재 Revision의 안전 검사 규칙 버전"
        },
        "acknowledged_by": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "현재 유효한 확인을 기록한 배정 검토자. 유효 확인이 없으면 null."
        },
        "acknowledged_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time"
            },
            {
              "type": "null"
            }
          ],
          "description": "현재 유효한 확인 시각. 유효 확인이 없으면 null."
        }
      },
      "additionalProperties": false,
      "required": [
        "status",
        "can_acknowledge",
        "revision_id",
        "warning_set_digest",
        "warning_summary",
        "rule_version",
        "acknowledged_by",
        "acknowledged_at"
      ],
      "description": "현재 검토 요청·배정 검토자·Revision·경고 Digest가 모두 일치하는 확인 상태. 재배정·권한 회수·정책 변경 시 기존 기록은 유효하지 않다."
    },
    "SensitiveWarningCount": {
      "type": "object",
      "properties": {
        "kind": {
          "type": "string",
          "description": "서버가 허용한 안전 경고 종류 코드"
        },
        "count": {
          "type": "integer",
          "minimum": 1,
          "description": "해당 종류의 경고 수"
        }
      },
      "additionalProperties": false,
      "required": [
        "kind",
        "count"
      ],
      "description": "원문 값이나 민감 문맥 없이 표시하는 민감 경고 종류별 건수"
    },
    "SensitiveWarningAcknowledgementInput": {
      "type": "object",
      "properties": {
        "expected_revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "요청자가 확인한 정식 Revision"
        },
        "expected_warning_set_digest": {
          "type": "string",
          "pattern": "^[0-9a-f]{64}$",
          "description": "현재 WARN 종류·건수·규칙 버전에 대해 서버가 계산한 SHA-256 Digest"
        }
      },
      "additionalProperties": false,
      "required": [
        "expected_revision_id",
        "expected_warning_set_digest"
      ],
      "description": "배정된 검토자가 전체 Revision의 현재 민감 WARN을 확인하는 요청"
    },
    "Output": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "대상별 출력 파일의 고유 ID."
        },
        "revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "정식 보고서 버전 식별자"
        },
        "audience_key": {
          "type": "string",
          "description": "동일 공개 범위·수신자 가시성 그룹 식별 키"
        },
        "config_digest": {
          "type": "string",
          "pattern": "^[0-9a-f]{64}$",
          "description": "대상별 출력 구성의 해시"
        },
        "file": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/FileRef",
              "description": "파일"
            },
            {
              "type": "null"
            }
          ],
          "description": "유효 출력 이력의 파일 참조. 삭제·만료·권한 회수된 출력 파일은 null. 검토·승인·발송에는 실제 유효 고정 바이트가 필요하다."
        },
        "author_name": {
          "type": "string",
          "description": "PDF에 표시할 인증된 작성자 이름"
        },
        "purpose": {
          "type": "string",
          "enum": [
            "review",
            "personal_export"
          ]
        },
        "render_spec_digest": {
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
        "document_digest": {
          "anyOf": [
            {
              "type": "string",
              "pattern": "^[0-9a-f]{64}$"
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
        "revision_id",
        "audience_key",
        "config_digest",
        "file",
        "author_name"
      ],
      "description": "대상별 출력 파일"
    },
    "OutputRequest": {
      "type": "object",
      "properties": {
        "expected_revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "요청자가 알고 있는 정식 버전 식별자"
        },
        "purpose": {
          "type": "string",
          "enum": [
            "review",
            "personal_export"
          ]
        }
      },
      "additionalProperties": false,
      "required": [
        "expected_revision_id"
      ],
      "description": "출력 준비 요청"
    },
    "Approval": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "승인 식별 정보의 고유 ID."
        },
        "revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "정식 보고서 버전 식별자"
        },
        "approved_at": {
          "type": "string",
          "format": "date-time",
          "description": "승인 확정 시각"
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
        "output_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uuid"
          },
          "description": "출력 식별자 목록"
        },
        "delivery_message_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uuid"
          },
          "description": "전달 메시지 식별자 목록"
        },
        "storage_task_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uuid"
          },
          "description": "외부 저장 작업 식별자 목록"
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "revision_id",
        "approved_at",
        "reviewer_id",
        "output_ids",
        "delivery_message_ids",
        "storage_task_ids"
      ],
      "description": "승인 식별 정보. 서버 내부 스냅샷은 ConfirmedReportBody의 확정 데이터를 사용하며 권한 없는 클라이언트에 전체 스냅샷을 반환하지 않는다.",
      "x-internal-snapshot-schema": {
        "$ref": "#/components/schemas/ConfirmedReportBody"
      }
    },
    "DeliverySummary": {
      "type": "object",
      "properties": {
        "approval_id": {
          "type": "string",
          "format": "uuid",
          "description": "승인 식별자"
        },
        "aggregate_status": {
          "type": "string",
          "enum": [
            "pending",
            "partial",
            "accepted",
            "failed",
            "unknown",
            "blocked"
          ],
          "description": "종합 처리 상태. 값: pending=해당 대상 처리 대기; partial=일부 메시지 접수; accepted=외부 서비스 접수 확인; failed=실패 확정; unknown=외부 처리 결과 불명확; blocked=해결 대기 또는 실행 차단"
        },
        "messages": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Message"
          },
          "description": "메시지 목록"
        },
        "storage": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/StorageTask"
          },
          "description": "외부 저장"
        }
      },
      "additionalProperties": false,
      "required": [
        "approval_id",
        "aggregate_status",
        "messages",
        "storage"
      ],
      "description": "승인본 전달·저장 종합 상태"
    },
    "Message": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "개별 Gmail 발송 메시지의 고유 ID."
        },
        "approval_id": {
          "type": "string",
          "format": "uuid",
          "description": "승인 식별자"
        },
        "job_id": {
          "type": "string",
          "format": "uuid",
          "description": "본인 소유의 유효 Job이 있을 때만 제공하는 대조 및 복구 조회 ID."
        },
        "status": {
          "type": "string",
          "enum": [
            "pending",
            "sending",
            "retry_wait",
            "accepted",
            "failed",
            "unknown",
            "blocked",
            "cancelled"
          ],
          "description": "개별 Gmail 발송 메시지의 처리 상태. 값: pending=Gmail 발송 대기; sending=외부 발송 중; retry_wait=안전 재시도 시각 대기; accepted=외부 서비스 접수 확인; failed=실패 확정; unknown=외부 처리 결과 불명확; blocked=해결 대기 또는 실행 차단; cancelled=취소됨"
        },
        "accepted_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time"
            },
            {
              "type": "null"
            }
          ],
          "description": "접수 시각"
        },
        "provider_message_id": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "외부 제공자가 발급한 메시지 식별자"
        },
        "error_code": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "차단·실패한 메시지의 안전한 원인 코드. WARN 확인 대기는 SENSITIVE_WARNING_ACK_REQUIRED."
        },
        "recipients": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/RecipientResult"
          },
          "description": "수신 대상 목록"
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "approval_id",
        "status",
        "accepted_at",
        "provider_message_id",
        "error_code",
        "recipients"
      ],
      "description": "개별 Gmail 발송 메시지"
    },
    "RecipientResult": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "메시지별 수신 대상 정보의 고유 ID."
        },
        "email": {
          "type": "string",
          "description": "이메일"
        },
        "address_kind": {
          "type": "string",
          "enum": [
            "to",
            "cc"
          ],
          "description": "메일 수신 구분(To/CC). 값: to=직접 수신; cc=참조 수신"
        },
        "registered_at_delivery": {
          "type": "boolean",
          "description": "발송이 접수된 시도 직전 가입 여부"
        },
        "receipt_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "수신 확인 식별자"
        },
        "delivery_roles": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "recipient",
              "reference",
              "reviewer",
              "followup_assignee",
              "required_recipient"
            ],
            "description": "고정 업무 역할"
          },
          "uniqueItems": true,
          "minItems": 1,
          "description": "승인 시 고정한 업무 역할"
        },
        "message_id": {
          "type": "string",
          "format": "uuid",
          "description": "수신 대상이 연결된 승인 메시지"
        },
        "accepted_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time",
              "description": "해당 전달 메시지의 Gmail 접수 확인 시각. 실제 도착·열람 시각이 아니다."
            },
            {
              "type": "null"
            }
          ],
          "description": "해당 전달 메시지의 Gmail 접수 확인 시각. 실제 도착·열람 시각이 아니다."
        },
        "viewed_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time"
            },
            {
              "type": "null"
            }
          ],
          "description": "가입 수신자가 서비스에서 전달본을 실제로 연 시각"
        },
        "confirmed_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time"
            },
            {
              "type": "null"
            }
          ],
          "description": "가입 수신자가 전달본을 명시적으로 확인한 시각"
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "email",
        "address_kind",
        "registered_at_delivery",
        "receipt_id",
        "delivery_roles",
        "message_id",
        "accepted_at",
        "viewed_at",
        "confirmed_at"
      ],
      "description": "메시지별 수신 대상 정보"
    },
    "StorageTask": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "목적지별 외부 저장 작업의 고유 ID."
        },
        "job_id": {
          "type": "string",
          "format": "uuid",
          "description": "본인 소유의 유효 Job이 있을 때만 제공하는 대조 및 복구 조회 ID."
        },
        "status": {
          "type": "string",
          "enum": [
            "pending",
            "writing",
            "succeeded",
            "failed",
            "unknown",
            "blocked",
            "retry_wait"
          ],
          "description": "목적지별 외부 저장 작업의 처리 상태. 값: pending=외부 저장 대기; writing=외부 파일 저장 중; succeeded=작업 성공 확정; failed=실패 확정; unknown=외부 처리 결과 불명확; blocked=해결 대기 또는 실행 차단; retry_wait=안전 재시도 시각 대기"
        },
        "destination_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "목적지 식별자"
            },
            {
              "type": "null"
            }
          ],
          "description": "목적지 식별자 연결이 삭제된 유효 이력에서만 null. 실행에 필요한 참조가 없으면 신규 동작 금지."
        },
        "error_code": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "차단·실패한 작업의 안전한 원인 코드. WARN 확인 대기는 SENSITIVE_WARNING_ACK_REQUIRED."
        },
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/StorageItem"
          },
          "description": "외부 저장 파일별 상태의 조회 항목 목록."
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "status",
        "destination_id",
        "error_code",
        "items"
      ],
      "description": "목적지별 외부 저장 작업"
    },
    "StorageItem": {
      "type": "object",
      "properties": {
        "role": {
          "type": "string",
          "enum": [
            "pdf",
            "json",
            "manifest"
          ],
          "description": "해당 대상에 배정된 역할. 값: pdf=PDF 파일; json=복구용 JSON; manifest=서명된 백업 목록"
        },
        "status": {
          "type": "string",
          "enum": [
            "pending",
            "writing",
            "succeeded",
            "failed",
            "unknown",
            "blocked",
            "retry_wait"
          ],
          "description": "외부 저장 파일별의 상태. 값: pending=외부 파일 저장 대기; writing=외부 파일 저장 중; succeeded=작업 성공 확정; failed=실패 확정; unknown=외부 처리 결과 불명확; blocked=해결 대기 또는 실행 차단; retry_wait=안전 재시도 시각 대기"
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
        }
      },
      "additionalProperties": false,
      "required": [
        "role",
        "status",
        "sha256"
      ],
      "description": "외부 저장 파일별 상태"
    },
    "ReceivedReport": {
      "type": "object",
      "properties": {
        "recipient_id": {
          "type": "string",
          "format": "uuid",
          "description": "수신 대상 식별자"
        },
        "approval_id": {
          "type": "string",
          "format": "uuid",
          "description": "승인 식별자"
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
        "pdf": {
          "$ref": "#/components/schemas/FileRef",
          "description": "PDF"
        },
        "permitted_attachments": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/FileRef"
          },
          "description": "현재 사용자에게 열람을 허용한 첨부 목록"
        },
        "expires_at": {
          "type": "string",
          "format": "date-time",
          "description": "해당 기록의 만료 시각"
        },
        "viewed_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time"
            },
            {
              "type": "null"
            }
          ],
          "description": "서비스 내 실제 열람 기록 시각"
        },
        "confirmed_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time"
            },
            {
              "type": "null"
            }
          ],
          "description": "명시 확인 시각"
        }
      },
      "additionalProperties": false,
      "required": [
        "recipient_id",
        "approval_id",
        "revision_id",
        "title",
        "pdf",
        "permitted_attachments",
        "expires_at",
        "viewed_at",
        "confirmed_at"
      ],
      "description": "가입 수신자에게 허용된 전달본"
    },
    "Receipt": {
      "type": "object",
      "properties": {
        "recipient_id": {
          "type": "string",
          "format": "uuid",
          "description": "수신 대상 식별자"
        },
        "viewed_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time"
            },
            {
              "type": "null"
            }
          ],
          "description": "서비스 내 실제 열람 기록 시각"
        },
        "confirmed_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time"
            },
            {
              "type": "null"
            }
          ],
          "description": "명시 확인 시각"
        }
      },
      "additionalProperties": false,
      "required": [
        "recipient_id",
        "viewed_at",
        "confirmed_at"
      ],
      "description": "열람·명시 수신 확인 기록"
    },
    "EvidenceTask": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "후속 업무 증빙 조건 및의 고유 ID."
        },
        "approval_id": {
          "type": "string",
          "format": "uuid",
          "description": "승인 식별자"
        },
        "assignee_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "후속 업무 담당자 식별자"
            },
            {
              "type": "null"
            }
          ],
          "description": "후속 업무 담당자 식별자 연결이 삭제된 유효 이력에서만 null. 실행에 필요한 참조가 없으면 신규 동작 금지."
        },
        "judge_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "독립 증빙 판정자 식별자"
        },
        "conditions": {
          "$ref": "#/components/schemas/EvidenceCondition",
          "description": "조건"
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
        "status": {
          "type": "string",
          "enum": [
            "waiting",
            "validating",
            "in_review",
            "satisfied",
            "unsatisfied",
            "unverified",
            "cancelled"
          ],
          "description": "후속 업무 증빙 조건 및의 상태. 값: waiting=증빙 제출 대기; validating=규칙 검증 중; in_review=독립 증빙 검토 중; satisfied=증빙 조건 충족; unsatisfied=증빙 조건 미충족; unverified=검증하지 못함; cancelled=취소됨"
        },
        "revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "고정 승인 버전"
        },
        "action_key": {
          "type": "string",
          "description": "승인된 후속 업무 식별 키"
        },
        "activated_at": {
          "type": "string",
          "format": "date-time",
          "description": "핵심 대상 접수로 활성화된 시각"
        },
        "activated_by_message_id": {
          "type": "string",
          "format": "uuid",
          "description": "활성화 근거 메시지"
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "approval_id",
        "assignee_id",
        "judge_id",
        "conditions",
        "deadline_at",
        "status",
        "revision_id",
        "action_key",
        "activated_at",
        "activated_by_message_id"
      ],
      "description": "후속 업무 증빙 조건 및 상태"
    },
    "EvidenceSubmit": {
      "type": "object",
      "description": "배정 담당자 명시 제출. 파일 업로드 및 서버 외부 다운로드 금지.",
      "properties": {
        "approval_id": {
          "type": "string",
          "format": "uuid",
          "description": "승인 식별자"
        },
        "links": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uri",
            "maxLength": 2048,
            "pattern": "^https?://",
            "description": "외부 증빙 링크(파일 서버 업로드 아님)"
          },
          "maxItems": 10,
          "uniqueItems": true,
          "description": "외부 링크 목록"
        },
        "description": {
          "type": "string",
          "maxLength": 4000,
          "description": "제출 설명"
        },
        "values": {
          "type": "object",
          "maxProperties": 30,
          "propertyNames": {
            "minLength": 1,
            "maxLength": 100
          },
          "additionalProperties": {
            "anyOf": [
              {
                "type": "string",
                "maxLength": 4000
              },
              {
                "type": "number"
              },
              {
                "type": "boolean"
              },
              {
                "type": "null"
              }
            ]
          },
          "description": "조건에 정의된 항목의 실제 제출값. 서버에서 정의된 타입·필수 여부·키를 검증."
        }
      },
      "additionalProperties": false,
      "required": [
        "approval_id",
        "links",
        "values"
      ]
    },
    "EvidenceSubmission": {
      "type": "object",
      "description": "링크·설명·값 제출 기록. 파일 원본 보관 없음.",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "제출 ID"
        },
        "task_id": {
          "type": "string",
          "format": "uuid",
          "description": "증빙 작업 ID"
        },
        "submitted_by": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "실제 인증 제출자"
            },
            {
              "type": "null"
            }
          ],
          "description": "실제 인증 제출자 연결이 삭제된 유효 이력에서만 null. 실행에 필요한 참조가 없으면 신규 동작 금지."
        },
        "links": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uri",
            "maxLength": 2048,
            "pattern": "^https?://",
            "description": "외부 증빙 링크(파일 서버 업로드 아님)"
          },
          "maxItems": 10,
          "uniqueItems": true,
          "description": "외부 링크 목록"
        },
        "description": {
          "anyOf": [
            {
              "type": "string",
              "maxLength": 4000,
              "description": "배정 담당자가 제출한 증빙 설명."
            },
            {
              "type": "null"
            }
          ],
          "description": "배정 담당자가 제출한 증빙 설명."
        },
        "values": {
          "type": "object",
          "maxProperties": 30,
          "propertyNames": {
            "minLength": 1,
            "maxLength": 100
          },
          "additionalProperties": {
            "anyOf": [
              {
                "type": "string",
                "maxLength": 4000
              },
              {
                "type": "number"
              },
              {
                "type": "boolean"
              },
              {
                "type": "null"
              }
            ]
          },
          "description": "조건에 정의된 항목의 실제 제출값. 서버에서 정의된 타입·필수 여부·키를 검증."
        },
        "submitted_at": {
          "type": "string",
          "format": "date-time",
          "description": "제출 시각"
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "task_id",
        "submitted_by",
        "links",
        "description",
        "values",
        "submitted_at"
      ]
    },
    "EvidenceJudge": {
      "type": "object",
      "properties": {
        "submission_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "독립 판정의 대상 실제 제출 ID. 시스템 기록을 검토할 때 null을 명시한다."
            },
            {
              "type": "null"
            }
          ],
          "description": "독립 판정의 대상 실제 제출 ID. 시스템 기록을 검토할 때 null을 명시한다."
        },
        "outcome": {
          "type": "string",
          "enum": [
            "satisfied",
            "unsatisfied",
            "unverified"
          ],
          "description": "처리 결과. 값: satisfied=증빙 조건 충족; unsatisfied=증빙 조건 미충족; unverified=검증하지 못함"
        },
        "reason": {
          "type": "string",
          "description": "사유",
          "minLength": 1,
          "maxLength": 4000
        }
      },
      "additionalProperties": false,
      "required": [
        "submission_id",
        "outcome",
        "reason"
      ],
      "description": "독립 증빙 판정 입력"
    },
    "EvidenceDecision": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "규칙/독립 사람 판정 기록의 고유 ID."
        },
        "submission_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "실제 제출 ID"
            },
            {
              "type": "null"
            }
          ],
          "description": "시스템 이벤트 자동 판정은 null 허용, 가짜 제출 없음."
        },
        "mode": {
          "type": "string",
          "enum": [
            "rule",
            "human"
          ],
          "description": "방식. 값: rule=객관적 규칙 검증; human=독립 검토자 판정"
        },
        "outcome": {
          "type": "string",
          "enum": [
            "satisfied",
            "unsatisfied",
            "unverified",
            "in_review"
          ],
          "description": "처리 결과. 값: satisfied=증빙 조건 충족; unsatisfied=증빙 조건 미충족; unverified=검증하지 못함; in_review=독립 증빙 검토 중"
        },
        "reason": {
          "type": "string",
          "description": "사유"
        },
        "decided_by": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "승인·판정·정정을 결정한 사용자 식별자"
        },
        "decided_at": {
          "type": "string",
          "format": "date-time",
          "description": "판정·결정 시각"
        },
        "task_id": {
          "type": "string",
          "format": "uuid",
          "description": "증빙 작업 ID"
        },
        "message_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "규칙 B의 판정 근거인 Gmail 접수 메시지 ID."
            },
            {
              "type": "null"
            }
          ],
          "description": "규칙 B의 판정 근거인 Gmail 접수 메시지 ID."
        },
        "receipt_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "규칙 C의 판정 근거인 실제 수신 확인 기록 ID."
            },
            {
              "type": "null"
            }
          ],
          "description": "규칙 C의 판정 근거인 실제 수신 확인 기록 ID."
        },
        "rule_version": {
          "anyOf": [
            {
              "type": "string",
              "description": "자동 판정에 적용한 규칙 버전. 사람 판정과 구분한다."
            },
            {
              "type": "null"
            }
          ],
          "description": "자동 판정에 적용한 규칙 버전. 사람 판정과 구분한다."
        },
        "basis": {
          "type": "object",
          "description": "판정 근거의 안전한 요약",
          "properties": {
            "checks": {
              "type": "array",
              "items": {
                "type": "string",
                "maxLength": 500,
                "description": "검증 결과 설명"
              },
              "maxItems": 50,
              "description": "검증 항목"
            }
          },
          "additionalProperties": false,
          "required": [
            "checks"
          ]
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "submission_id",
        "mode",
        "outcome",
        "reason",
        "decided_by",
        "decided_at",
        "task_id",
        "message_id",
        "receipt_id",
        "rule_version",
        "basis"
      ],
      "description": "규칙/독립 사람 판정 기록. task_id에 연결하고 제출·메시지·수신 확인 근거를 선택한다. 실제 업무 성과/품질의 보증이 아니다. 중복 이벤트 재처리 시 판정 중복 금지."
    },
    "Confirmation": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "요청별 확인·평가 제외 기록의 고유 ID."
        },
        "request_id": {
          "type": "string",
          "format": "uuid",
          "description": "확인 대상 업무 요청의 ID(requests.id). HTTP 문의·추적 식별자와 다르다."
        },
        "user_id": {
          "type": "string",
          "format": "uuid",
          "description": "사용자 식별자"
        },
        "classification": {
          "type": "string",
          "enum": [
            "confirmed",
            "unconfirmed",
            "unavailable",
            "excluded"
          ],
          "description": "요청별 사용자 확인 및 평가 제외 분류. 값: confirmed=명시 확인됨; unconfirmed=명시 확인 없음; unavailable=확인 기회 불명·확인 불가; excluded=평가 또는 선택 제외"
        },
        "opportunity_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time"
            },
            {
              "type": "null"
            }
          ],
          "description": "사용자가 확인할 기회가 검증된 시각"
        },
        "confirmed_at": {
          "anyOf": [
            {
              "type": "string",
              "format": "date-time"
            },
            {
              "type": "null"
            }
          ],
          "description": "명시 확인 시각"
        },
        "exclusion_reason": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "제외 사유"
        },
        "confirmation_kind": {
          "anyOf": [
            {
              "type": "string",
              "enum": [
                "explicit",
                "domain_action"
              ],
              "description": "일반 명시 확인인지 도메인 완료 행동에 따른 확인인지 구분."
            },
            {
              "type": "null"
            }
          ],
          "description": "일반 명시 확인인지 도메인 완료 행동에 따른 확인인지 구분."
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "request_id",
        "user_id",
        "classification",
        "opportunity_at",
        "confirmed_at",
        "exclusion_reason",
        "confirmation_kind"
      ],
      "description": "요청별 확인·평가 제외 기록"
    },
    "CorrectionInput": {
      "type": "object",
      "properties": {
        "reason": {
          "type": "string",
          "description": "사유"
        }
      },
      "additionalProperties": false,
      "required": [
        "reason"
      ],
      "description": "확인 기록 정정 요청 입력"
    },
    "CorrectionDecision": {
      "type": "object",
      "properties": {
        "classification": {
          "type": "string",
          "enum": [
            "confirmed",
            "unconfirmed",
            "unavailable",
            "excluded"
          ],
          "description": "요청별 사용자 확인 및 평가 제외 분류. 값: confirmed=명시 확인됨; unconfirmed=명시 확인 없음; unavailable=확인 기회 불명·확인 불가; excluded=평가 또는 선택 제외"
        },
        "reason": {
          "type": "string",
          "description": "사유"
        }
      },
      "additionalProperties": false,
      "required": [
        "classification",
        "reason"
      ],
      "description": "관리자 정정 판정"
    },
    "AdminExclude": {
      "type": "object",
      "properties": {
        "user_id": {
          "type": "string",
          "format": "uuid",
          "description": "사용자 식별자"
        },
        "excluded": {
          "type": "boolean",
          "description": "제외"
        },
        "reason": {
          "type": "string",
          "description": "사유"
        }
      },
      "additionalProperties": false,
      "required": [
        "user_id",
        "excluded",
        "reason"
      ],
      "description": "관리자 전체 알림 제외 설정"
    },
    "DictionaryEntry": {
      "type": "object",
      "properties": {
        "term": {
          "type": "string",
          "description": "용어"
        },
        "standard_form": {
          "type": "string",
          "description": "표준 표기"
        },
        "pronunciation": {
          "type": "string",
          "description": "발음"
        },
        "aliases": {
          "type": "array",
          "items": {
            "type": "string"
          },
          "description": "별칭 목록"
        },
        "enabled": {
          "type": "boolean",
          "description": "활성화"
        }
      },
      "additionalProperties": false,
      "required": [
        "term",
        "standard_form",
        "aliases",
        "enabled"
      ],
      "description": "팀 단어집 항목"
    },
    "Dictionary": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "팀 단어집 버전 정보의 고유 ID."
        },
        "org_id": {
          "type": "string",
          "format": "uuid",
          "description": "팀 식별자"
        },
        "scope": {
          "type": "string",
          "description": "이 기록이 적용되는 권한·자료·팀 범위"
        },
        "version_id": {
          "type": "string",
          "format": "uuid",
          "description": "버전 식별자"
        },
        "version_no": {
          "type": "integer",
          "format": "int32",
          "description": "내부 정식 버전 번호"
        },
        "entries": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/DictionaryEntry"
          },
          "description": "팀 단어집 용어 항목 목록"
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "org_id",
        "scope",
        "version_id",
        "version_no",
        "entries"
      ],
      "description": "팀 단어집 버전 정보"
    },
    "DictionaryInput": {
      "type": "object",
      "properties": {
        "scope": {
          "type": "string",
          "description": "이 기록이 적용되는 권한·자료·팀 범위"
        },
        "expected_version_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "요청자가 알고 있는 대상 버전 식별자"
        },
        "entries": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/DictionaryEntry"
          },
          "description": "팀 단어집 용어 항목 목록"
        }
      },
      "additionalProperties": false,
      "required": [
        "scope",
        "expected_version_id",
        "entries"
      ],
      "description": "단어집 등록·변경 요청"
    },
    "BackupPackage": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "복구용 백업 묶음의 고유 ID."
        },
        "revision_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "정식 보고서 버전 식별자"
            },
            {
              "type": "null"
            }
          ],
          "description": "백업 원본 정식 버전 ID. 정식 버전의 참조가 삭제된 유효 백업 이력에서는 null. 기존 승인·권한은 복구되지 않는다."
        },
        "pdf": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/FileRef",
              "description": "PDF"
            },
            {
              "type": "null"
            }
          ],
          "description": "백업 PDF 참조. 해당 파일이 삭제되거나 접근이 차단되면 null."
        },
        "json_file": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/FileRef",
              "description": "복구용 JSON 파일"
            },
            {
              "type": "null"
            }
          ],
          "description": "복구용 JSON 참조. 해당 파일이 삭제되거나 접근이 차단되면 null."
        },
        "manifest": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/FileRef",
              "description": "서명된 백업 목록"
            },
            {
              "type": "null"
            }
          ],
          "description": "서명된 백업 목록 파일 참조. 해당 파일이 삭제되거나 접근이 차단되면 null."
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "revision_id",
        "pdf",
        "json_file",
        "manifest"
      ],
      "description": "복구용 백업 묶음"
    },
    "BackupCheck": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "외부 백업 확인 결과의 고유 ID."
        },
        "source_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "자료 출처 식별자"
            },
            {
              "type": "null"
            }
          ],
          "description": "자료 출처 식별자 연결이 삭제된 유효 이력에서만 null. 실행에 필요한 참조가 없으면 신규 동작 금지."
        },
        "revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "정식 보고서 버전 식별자"
        },
        "pdf_presence": {
          "type": "string",
          "enum": [
            "present",
            "absent",
            "unverified"
          ],
          "description": "PDF 존재 여부. 값: present=존재 확인; absent=없음 확인; unverified=검증하지 못함"
        },
        "byte_match": {
          "type": "string",
          "enum": [
            "match",
            "mismatch",
            "unverified"
          ],
          "description": "비교 대상 파일 바이트 일치 여부. 값: match=동일 바이트 확인; mismatch=다른 바이트 확인; unverified=검증하지 못함"
        },
        "json_presence": {
          "type": "string",
          "enum": [
            "present",
            "absent",
            "unverified"
          ],
          "description": "복구용 JSON 존재 여부. 값: present=존재 확인; absent=없음 확인; unverified=검증하지 못함"
        },
        "manifest_presence": {
          "type": "string",
          "enum": [
            "present",
            "absent",
            "unverified"
          ],
          "description": "서명된 백업 목록 존재 여부. 값: present=존재 확인; absent=없음 확인; unverified=검증하지 못함"
        },
        "integrity": {
          "type": "string",
          "enum": [
            "valid",
            "invalid",
            "unverified"
          ],
          "description": "무결성. 값: valid=유효 입력·검증 통과; invalid=검증 실패 또는 무효; unverified=검증하지 못함"
        },
        "restorability": {
          "type": "string",
          "enum": [
            "restorable",
            "not_restorable",
            "unverified"
          ],
          "description": "복원 가능 여부. 값: restorable=복원 가능 확인; not_restorable=복원 불가; unverified=검증하지 못함"
        },
        "checked_at": {
          "type": "string",
          "format": "date-time",
          "description": "검사 완료 시각"
        },
        "pdf_preserved": {
          "type": "boolean",
          "description": "대상 문서/버전·권한·PDF 존재·해시 일치 확인 결과"
        },
        "preservation_choice": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/BackupPreservationChoice"
            },
            {
              "type": "null"
            }
          ],
          "description": "해당 버전의 선택 기록, 없으면 null"
        }
      },
      "additionalProperties": false,
      "required": [
        "id",
        "source_id",
        "revision_id",
        "pdf_presence",
        "byte_match",
        "json_presence",
        "manifest_presence",
        "integrity",
        "restorability",
        "checked_at",
        "pdf_preserved",
        "preservation_choice"
      ],
      "description": "외부 백업 확인 결과"
    },
    "BackupCheckInput": {
      "type": "object",
      "properties": {
        "revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "정식 보고서 버전 식별자"
        },
        "source_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uuid"
          },
          "description": "입력·저장 위치 식별자 목록"
        }
      },
      "additionalProperties": false,
      "required": [
        "revision_id",
        "source_ids"
      ],
      "description": "백업 확인 요청"
    },
    "BackupImport": {
      "type": "object",
      "properties": {
        "pdf_upload_id": {
          "type": "string",
          "format": "uuid",
          "description": "PDF 업로드 식별자"
        },
        "json_upload_id": {
          "type": "string",
          "format": "uuid",
          "description": "복구용 JSON 업로드 식별자"
        },
        "manifest_upload_id": {
          "type": "string",
          "format": "uuid",
          "description": "서명된 백업 목록 업로드 식별자"
        },
        "conflict_choice": {
          "type": "string",
          "enum": [
            "use_imported",
            "keep_existing"
          ],
          "description": "충돌 선택. 값: use_imported=가져온 내용 선택; keep_existing=기존 내용 유지"
        }
      },
      "additionalProperties": false,
      "required": [
        "pdf_upload_id",
        "json_upload_id",
        "manifest_upload_id"
      ],
      "description": "외부 백업 재등록 요청"
    },
    "BackupImportResult": {
      "type": "object",
      "properties": {
        "status": {
          "type": "string",
          "enum": [
            "registered",
            "conflict"
          ],
          "description": "외부 백업 재등록 결과의 처리 상태. 값: registered=재등록 완료; conflict=충돌"
        },
        "report_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "보고서 식별자"
        },
        "revision_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "정식 보고서 버전 식별자"
        },
        "conflicting_revision_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uuid"
          },
          "description": "충돌한 정식 버전 식별자 목록"
        }
      },
      "additionalProperties": false,
      "required": [
        "status",
        "report_id",
        "revision_id",
        "conflicting_revision_ids"
      ],
      "description": "외부 백업 재등록 결과"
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
    "DeleteConfirm": {
      "type": "object",
      "properties": {
        "impact_digest": {
          "type": "string",
          "pattern": "^[0-9a-f]{64}$",
          "description": "삭제 영향 범위 확인용 해시"
        },
        "remember_scope": {
          "type": "boolean",
          "description": "기억 허용·적용 범위"
        },
        "confirmed": {
          "type": "boolean",
          "description": "명시 확인"
        },
        "team_dispositions": {
          "type": "array",
          "description": "마지막 관리자 탈퇴에서 팀별 선택; 미리보기 팀과 정확히 일치해야 함",
          "items": {
            "$ref": "#/components/schemas/TeamDisposition"
          }
        }
      },
      "additionalProperties": false,
      "required": [
        "impact_digest",
        "remember_scope",
        "confirmed"
      ],
      "description": "삭제 최종 확인 요청"
    },
    "TeamDisposition": {
      "type": "object",
      "description": "마지막 관리자 탈퇴의 팀별 백업·보존 선택",
      "properties": {
        "org_id": {
          "type": "string",
          "format": "uuid",
          "description": "마지막 관리자인 팀 ID"
        },
        "expected_revision": {
          "type": "integer",
          "format": "int64",
          "minimum": 1,
          "description": "미리보기 시점 팀 변경 버전"
        },
        "backup_choice": {
          "type": "string",
          "enum": [
            "acknowledged",
            "skip"
          ],
          "description": "백업 확인 또는 건너뛰기"
        },
        "retention": {
          "type": "string",
          "enum": [
            "delete_now",
            "retain_90d"
          ],
          "description": "접근 차단 후 팀 데이터 삭제 시점"
        }
      },
      "required": [
        "org_id",
        "expected_revision",
        "backup_choice",
        "retention"
      ],
      "additionalProperties": false
    },
    "TeamBackupExport": {
      "type": "object",
      "description": "탈퇴 확정 전 팀 백업 요청",
      "properties": {
        "impact_digest": {
          "type": "string",
          "pattern": "^[0-9a-f]{64}$",
          "description": "삭제 영향 범위 확인용 SHA-256 digest"
        },
        "expected_revision": {
          "type": "integer",
          "format": "int64",
          "minimum": 1,
          "description": "미리보기 시점 팀 변경 버전"
        }
      },
      "required": [
        "impact_digest",
        "expected_revision"
      ],
      "additionalProperties": false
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
    "Health": {
      "type": "object",
      "properties": {
        "status": {
          "type": "string",
          "enum": [
            "ok",
            "degraded"
          ],
          "description": "최소 서비스 상태 확인의 처리 상태. 값: ok=정상; degraded=일부 기능 상태 저하"
        }
      },
      "additionalProperties": false,
      "required": [
        "status"
      ],
      "description": "최소 서비스 상태 확인"
    },
    "SyncState": {
      "type": "object",
      "properties": {
        "state_version": {
          "type": "integer",
          "format": "int64",
          "description": "사용자에게 보이는 확정 상태 변경 번호"
        },
        "server_time": {
          "type": "string",
          "format": "date-time",
          "description": "서버 시각"
        },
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
        "requests": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Request"
          },
          "description": "요청 목록"
        },
        "review_pending": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/ReviewSummary"
          },
          "description": "본인에게 배정된 검토 대기 업무 목록"
        },
        "pending_pc_commands": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/PcCommand"
          },
          "description": "해당 기기의 미처리 PC 조작 요청 목록"
        }
      },
      "additionalProperties": false,
      "required": [
        "state_version",
        "server_time",
        "active_run",
        "requests",
        "review_pending",
        "pending_pc_commands"
      ],
      "description": "재접속 시 서버 최신 상태"
    },
    "RetryInput": {
      "type": "object",
      "properties": {
        "reason": {
          "type": "string",
          "description": "사유"
        }
      },
      "additionalProperties": false,
      "description": "안전한 작업 재시도 요청"
    },
    "UnknownResolution": {
      "type": "object",
      "properties": {
        "resolution": {
          "type": "string",
          "enum": [
            "request_reconciliation",
            "confirm_no_effect",
            "confirm_accepted"
          ],
          "description": "외부 처리 결과 확인·해결 방식. 값: request_reconciliation=외부 결과 확인 요청; confirm_no_effect=외부 미실행·미접수 증거 확인; confirm_accepted=외부 접수 증거 확인"
        },
        "provider_reference": {
          "type": "string",
          "description": "외부 처리 결과를 확인할 수 있는 제공자 참조"
        },
        "reason": {
          "type": "string",
          "description": "사유"
        }
      },
      "additionalProperties": false,
      "required": [
        "resolution",
        "reason"
      ],
      "description": "결과 불명확 작업의 해결 요청. 권한 있는 해결자와 검증 가능한 근거. 사용자 선언만으로 접수 확정 금지."
    },
    "IntegrationList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Integration"
          },
          "description": "외부 서비스 연동 정보의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "외부 서비스 연동 정보 목록"
    },
    "SourceList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Source"
          },
          "description": "입력·저장 위치 정보의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "입력·저장 위치 정보 목록"
    },
    "AbsenceList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Absence"
          },
          "description": "부재 기간의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "부재 기간 목록"
    },
    "ChannelList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Channel"
          },
          "description": "외부 알림 목적지의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "외부 알림 목적지 목록"
    },
    "WorkflowList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Workflow"
          },
          "description": "업무 기록의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "업무 기록 목록"
    },
    "RunList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Run"
          },
          "description": "업무 작성 실행 상태의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "업무 작성 실행 상태 목록"
    },
    "ScheduleList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Schedule"
          },
          "description": "정기 일정의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "정기 일정 목록"
    },
    "OccurrenceList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Occurrence"
          },
          "description": "예약 실행 회차의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "예약 실행 회차 목록"
    },
    "RequestList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Request"
          },
          "description": "완료 조건이 있는 사용자 요청의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "완료 조건이 있는 사용자 요청 목록"
    },
    "ReviewList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/ReviewSummary"
          },
          "description": "검토 요청 목록 항목의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "검토 요청 목록"
    },
    "InputList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/InputItem"
          },
          "description": "선택한 개별 자료의 실제 상태의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "실제 선택 자료 목록"
    },
    "DocumentList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Document"
          },
          "description": "원본 문서의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "원본 문서 목록"
    },
    "DocumentVersionList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/DocumentVersion"
          },
          "description": "원본 버전의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "원본 버전 목록"
    },
    "RevisionList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Revision"
          },
          "description": "보고서 정식 버전의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "보고서 정식 버전 목록"
    },
    "CheckList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/ReportCheck"
          },
          "description": "AI 보고서 검수 결과의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "AI 보고서 검수 기록 목록"
    },
    "OutputList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Output"
          },
          "description": "대상별 출력 파일의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "대상별 출력 파일 목록"
    },
    "ApprovalList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Approval"
          },
          "description": "승인 식별 정보의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "승인 확정 기록 목록"
    },
    "ReceivedList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/ReceivedReport"
          },
          "description": "가입 수신자에게 허용된 전달본의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "허용된 수신 보고서 목록"
    },
    "EvidenceList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/EvidenceTask"
          },
          "description": "후속 업무 증빙 조건 및 상태의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "증빙 조건 목록"
    },
    "EvidenceSubmissionList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/EvidenceSubmission"
          },
          "description": "링크·설명·값 제출 기록의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "증빙 제출 기록 목록"
    },
    "ConfirmationList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Confirmation"
          },
          "description": "요청별 확인·평가 제외 기록의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "요청별 확인·평가 제외 기록 목록"
    },
    "DictionaryList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Dictionary"
          },
          "description": "팀 단어집 버전 정보의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "팀 단어집 버전 정보 목록"
    },
    "BackupCheckList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/BackupCheck"
          },
          "description": "외부 백업 확인 결과의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "외부 백업 확인 결과 목록"
    },
    "PcCommandList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/PcCommand"
          },
          "description": "PC 파일 조작 요청의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "PC 파일 조작 요청 목록"
    },
    "JobList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Job"
          },
          "description": "서버 작업 상태의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ],
      "description": "서버 작업 상태 목록"
    },
    "UploadLink": {
      "type": "object",
      "properties": {
        "upload_id": {
          "type": "string",
          "format": "uuid",
          "description": "업로드 식별자"
        },
        "initial_classification": {
          "type": "string",
          "enum": [
            "L1",
            "L2",
            "L3"
          ],
          "description": "직접 입력 자료의 최초 등급. direct 입력에는 필수이며 자동 수집·PC 확보는 생략해 경계별 출처 기본값을 적용한다."
        }
      },
      "additionalProperties": false,
      "required": [
        "upload_id"
      ],
      "description": "업로드 파일 연결 요청"
    },
    "ReviewerAssignment": {
      "type": "object",
      "properties": {
        "report_id": {
          "type": "string",
          "format": "uuid",
          "description": "보고서 식별자"
        },
        "reviewer_id": {
          "type": "string",
          "format": "uuid",
          "description": "업무별 독립 보고서 검토자 식별자"
        },
        "revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "정식 보고서 버전 식별자"
        },
        "pending_review_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid"
            },
            {
              "type": "null"
            }
          ],
          "description": "현재 검토 대기 요청 식별자"
        }
      },
      "additionalProperties": false,
      "required": [
        "report_id",
        "reviewer_id",
        "revision_id",
        "pending_review_id"
      ],
      "description": "독립 검토자 배정 정보"
    },
    "CorrectionRequest": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid",
          "description": "독립 증빙 판정자 식별자"
        },
        "confirmation_id": {
          "type": "string",
          "format": "uuid",
          "description": "독립 증빙 판정자 식별자"
        },
        "status": {
          "type": "string",
          "enum": [
            "pending",
            "resolved"
          ],
          "description": "정정 요청의 상태. 값: pending=관리자 정정 검토 대기; resolved=정정 처리 완료"
        },
        "reason": {
          "type": "string",
          "description": "채널 연결 인증 요청의 위조 방지 검증 값."
        },
        "created_at": {
          "type": "string",
          "format": "date-time",
          "description": "생성 시각"
        }
      },
      "required": [
        "id",
        "confirmation_id",
        "status",
        "reason",
        "created_at"
      ],
      "additionalProperties": false,
      "description": "정정 요청 상태"
    },
    "InputFailure": {
      "type": "object",
      "properties": {
        "error_code": {
          "type": "string",
          "enum": [
            "UPLOAD_FAILED",
            "SOURCE_ACCESS_FAILED",
            "SOURCE_COLLECTION_FAILED",
            "EXTRACTION_FAILED",
            "PC_OFFLINE",
            "PC_REAUTH_REQUIRED",
            "PC_PERMISSION_REVOKED"
          ],
          "description": "실패 원인 식별 코드. 값: UPLOAD_FAILED=선택 파일 업로드 실패; SOURCE_ACCESS_FAILED=선택 자료 접근 실패; SOURCE_COLLECTION_FAILED=선택 자료 수집 실패; EXTRACTION_FAILED=자료 본문 추출 실패; PC_OFFLINE=PC 브라우저 미접속; PC_REAUTH_REQUIRED=PC 폴더 재승인 필요; PC_PERMISSION_REVOKED=PC 폴더 접근 권한 회수"
        },
        "upload_id": {
          "type": "string",
          "format": "uuid",
          "description": "독립 증빙 판정자 식별자"
        }
      },
      "required": [
        "error_code"
      ],
      "additionalProperties": false,
      "description": "실제 선택 자료 확보 실패 기록"
    },
    "ChannelConnectionInput": {
      "type": "object",
      "properties": {
        "provider": {
          "type": "string",
          "enum": [
            "slack",
            "discord"
          ],
          "description": "외부 서비스 제공자. 값: slack=Slack 알림 채널; discord=Discord 알림 채널"
        },
        "credential": {
          "type": "string",
          "writeOnly": true,
          "description": "외부 채널 인증 자격 증명(민감 정보)"
        },
        "return_to": {
          "type": "string",
          "description": "채널 연결 인증 요청의 위조 방지 검증 값."
        }
      },
      "required": [
        "provider"
      ],
      "additionalProperties": false,
      "description": "외부 알림 채널 인증 시작 입력"
    },
    "ChannelConnection": {
      "type": "object",
      "properties": {
        "status": {
          "type": "string",
          "enum": [
            "authorization_required",
            "connected",
            "verification_failed"
          ],
          "description": "외부 채널 인증·연결 결과의 처리 상태. 값: authorization_required=외부 서비스 동의 필요; connected=연동 확인; verification_failed=연동 검증 실패"
        },
        "authorization_url": {
          "anyOf": [
            {
              "type": "string",
              "description": "채널 연결 인증 요청의 위조 방지 검증 값."
            },
            {
              "type": "null"
            }
          ],
          "description": "외부 서비스 동의 화면 주소"
        },
        "integration_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "독립 증빙 판정자 식별자"
            },
            {
              "type": "null"
            }
          ],
          "description": "외부 연동 식별자"
        }
      },
      "required": [
        "status",
        "authorization_url",
        "integration_id"
      ],
      "additionalProperties": false,
      "description": "외부 채널 인증·연결 결과"
    },
    "ChannelConnectionCallback": {
      "type": "object",
      "properties": {
        "provider": {
          "type": "string",
          "enum": [
            "slack",
            "discord"
          ],
          "description": "외부 서비스 제공자. 값: slack=Slack 알림 채널; discord=Discord 알림 채널"
        },
        "code": {
          "type": "string",
          "description": "채널 연결 인증 요청의 위조 방지 검증 값."
        },
        "state": {
          "type": "string",
          "description": "채널 연결 인증 요청의 위조 방지 검증 값."
        }
      },
      "required": [
        "provider",
        "code",
        "state"
      ],
      "additionalProperties": false,
      "description": "외부 채널 인증 완료 입력"
    },
    "BackupList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/BackupPackage"
          },
          "description": "복구용 백업 묶음의 조회 항목 목록."
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string",
              "description": "채널 연결 인증 요청의 위조 방지 검증 값."
            },
            {
              "type": "null"
            }
          ],
          "description": "다음 목록 조회 위치 키"
        }
      },
      "required": [
        "items",
        "next_cursor"
      ],
      "additionalProperties": false,
      "description": "복구용 백업 묶음 목록"
    },
    "EvidenceCondition": {
      "type": "object",
      "description": "확정 증빙 조건. 규칙 A 전달/B 해줘 Gmail 접수/C 해당 수신자 본인 확인/독립 판정. AI·범용 스크립트 없음.",
      "properties": {
        "description": {
          "type": "string",
          "minLength": 1,
          "maxLength": 4000,
          "description": "조건 설명"
        },
        "required_information": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/EvidenceFieldDefinition"
          },
          "maxItems": 30,
          "description": "타입 있는 필수 입력 정의"
        },
        "allow_links": {
          "type": "boolean",
          "description": "링크 제출 허용"
        },
        "rule_key": {
          "type": "string",
          "enum": [
            "delivery",
            "gmail_send",
            "receipt_confirmation",
            "manual"
          ],
          "description": "승인 조건의 판정 규칙. 값: delivery=규칙 A 전달; gmail_send=규칙 B 시스템 송신; receipt_confirmation=규칙 C 명시 수신; manual=독립 사람 판정"
        },
        "rule_parameters": {
          "description": "해당 규칙에 맞는 검증된 매개변수",
          "oneOf": [
            {
              "$ref": "#/components/schemas/EvidenceDeliveryParameters"
            },
            {
              "$ref": "#/components/schemas/EvidenceGmailParameters"
            },
            {
              "$ref": "#/components/schemas/EvidenceReceiptParameters"
            },
            {
              "$ref": "#/components/schemas/Empty"
            }
          ]
        }
      },
      "additionalProperties": false,
      "required": [
        "description",
        "required_information",
        "allow_links",
        "rule_key",
        "rule_parameters"
      ],
      "allOf": [
        {
          "if": {
            "properties": {
              "rule_key": {
                "const": "delivery"
              }
            },
            "required": [
              "rule_key"
            ]
          },
          "then": {
            "properties": {
              "rule_parameters": {
                "$ref": "#/components/schemas/EvidenceDeliveryParameters"
              }
            }
          }
        },
        {
          "if": {
            "properties": {
              "rule_key": {
                "const": "gmail_send"
              }
            },
            "required": [
              "rule_key"
            ]
          },
          "then": {
            "properties": {
              "rule_parameters": {
                "$ref": "#/components/schemas/EvidenceGmailParameters"
              }
            }
          }
        },
        {
          "if": {
            "properties": {
              "rule_key": {
                "const": "receipt_confirmation"
              }
            },
            "required": [
              "rule_key"
            ]
          },
          "then": {
            "properties": {
              "rule_parameters": {
                "$ref": "#/components/schemas/EvidenceReceiptParameters"
              }
            }
          }
        },
        {
          "if": {
            "properties": {
              "rule_key": {
                "const": "manual"
              }
            },
            "required": [
              "rule_key"
            ]
          },
          "then": {
            "properties": {
              "rule_parameters": {
                "$ref": "#/components/schemas/Empty"
              }
            }
          }
        }
      ]
    },
    "ConfirmedFollowup": {
      "type": "object",
      "description": "승인 가능한 실제 후속 업무. 기한·독립 판정자 필요 여부는 양식 및 검증 규칙에 따라 서버 검사.",
      "properties": {
        "action_key": {
          "type": "string",
          "description": "승인 보고서에 고정한 후속 조치 식별 키"
        },
        "description": {
          "type": "string",
          "description": "설명"
        },
        "assignee_id": {
          "type": "string",
          "format": "uuid",
          "description": "서버가 확인한 가입 담당자 ID"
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
        "conditions": {
          "$ref": "#/components/schemas/EvidenceCondition",
          "description": "승인 스냅샷에 고정한 확정 증빙 조건."
        },
        "judge_id": {
          "anyOf": [
            {
              "type": "string",
              "format": "uuid",
              "description": "업로드 식별자. 확인 기록 식별자. 해당 레코드 고유 식별자. 작업이 처리할 실제 대상 식별자"
            },
            {
              "type": "null"
            }
          ],
          "description": "독립 증빙 판정자 식별자"
        },
        "source_refs": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/SourceRef"
          },
          "maxItems": 100,
          "description": "후속 업무 후보의 원문 근거"
        }
      },
      "additionalProperties": false,
      "required": [
        "action_key",
        "description",
        "assignee_id",
        "deadline_at",
        "conditions",
        "judge_id"
      ]
    },
    "ConfirmedReportBody": {
      "oneOf": [
        {
          "$ref": "#/components/schemas/LegacyConfirmedReportBody"
        },
        {
          "$ref": "#/components/schemas/ConfirmedTemplateDataV2"
        }
      ]
    },
    "ReviewApprove": {
      "type": "object",
      "description": "독립 보고서 승인. 예상 버전 및 검토 시 고정 구성 일치 필수.",
      "properties": {
        "expected_revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "예상 정식 버전"
        },
        "expected_config_digest": {
          "type": "string",
          "pattern": "^[0-9a-f]{64}$",
          "description": "검토 중 확인한 고정 구성 해시"
        }
      },
      "additionalProperties": false,
      "required": [
        "expected_revision_id",
        "expected_config_digest"
      ]
    },
    "ReviewReject": {
      "type": "object",
      "description": "독립 보고서 반려. 대상 버전 항목과 사유 필수.",
      "properties": {
        "expected_revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "예상 정식 버전"
        },
        "reason": {
          "type": "string",
          "minLength": 1,
          "maxLength": 4000,
          "description": "반려 사유"
        },
        "section_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "description": "대상 정식 버전의 실제 항목 ID"
          },
          "minItems": 1,
          "uniqueItems": true,
          "description": "legacy section IDs or v2 stable semantic block IDs; nonempty."
        }
      },
      "additionalProperties": false,
      "required": [
        "expected_revision_id",
        "reason",
        "section_ids"
      ]
    },
    "EvidenceFieldDefinition": {
      "type": "object",
      "description": "조건에 고정되는 제한된 필수 입력 항목. 실행 코드가 아니다.",
      "properties": {
        "key": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100,
          "description": "조건 내 고유 키"
        },
        "label": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200,
          "description": "사용자 표시명"
        },
        "type": {
          "type": "string",
          "enum": [
            "text",
            "number",
            "integer",
            "boolean",
            "date",
            "url"
          ],
          "description": "텍스트/숫자/정수/참거짓/날짜/URL"
        },
        "required": {
          "type": "boolean",
          "description": "필수값 여부"
        }
      },
      "additionalProperties": false,
      "required": [
        "key",
        "label",
        "type",
        "required"
      ]
    },
    "EvidenceDeliveryParameters": {
      "type": "object",
      "description": "규칙 A 전달: 배정 담당자의 명시 제출 및 조건 충족.",
      "properties": {
        "require_link": {
          "type": "boolean",
          "description": "링크 필수 여부"
        },
        "require_description": {
          "type": "boolean",
          "description": "설명 필수 여부"
        }
      },
      "additionalProperties": false,
      "required": [
        "require_link",
        "require_description"
      ]
    },
    "EvidenceGmailParameters": {
      "type": "object",
      "description": "규칙 B 송신: 승인된 지정 대상 Gmail 메시지 접수 근거.",
      "properties": {
        "recipient_email": {
          "type": "string",
          "format": "email",
          "description": "승인 당시 지정된 송신 대상"
        }
      },
      "additionalProperties": false,
      "required": [
        "recipient_email"
      ]
    },
    "EvidenceReceiptParameters": {
      "type": "object",
      "description": "규칙 C 수신: 지정 가입 수신자 본인의 명시 확인.",
      "properties": {
        "recipient_user_id": {
          "type": "string",
          "format": "uuid",
          "description": "전달 당시 가입한 지정 수신자"
        },
        "recipient_email": {
          "type": "string",
          "format": "email",
          "description": "승인된 전달 대상 이메일"
        }
      },
      "additionalProperties": false,
      "required": [
        "recipient_user_id",
        "recipient_email"
      ]
    },
    "WorkflowNotificationPreference": {
      "type": "object",
      "description": "인증된 수신자 본인의 업무별 설정과 개인 기본값. 제외·부재·임박 정책은 발행 직전 적용.",
      "properties": {
        "workflow_id": {
          "type": "string",
          "format": "uuid",
          "description": "업무 ID"
        },
        "user_id": {
          "type": "string",
          "format": "uuid",
          "description": "본인 사용자 ID"
        },
        "interval_min": {
          "anyOf": [
            {
              "type": "integer",
              "minimum": 5,
              "maximum": 120,
              "description": "인증된 수신자 본인의 업무별 반복 알림 간격(분). null이면 개인 기본값 사용."
            },
            {
              "type": "null"
            }
          ],
          "description": "인증된 수신자 본인의 업무별 반복 알림 간격(분). null이면 개인 기본값 사용."
        },
        "default_interval_min": {
          "type": "integer",
          "minimum": 5,
          "maximum": 120,
          "description": "본인의 기본 간격 분"
        },
        "effective_interval_min": {
          "type": "integer",
          "minimum": 5,
          "maximum": 120,
          "description": "업무별 값 또는 개인 기본값(임박·제외·외부 한도 적용 전)"
        }
      },
      "additionalProperties": false,
      "required": [
        "workflow_id",
        "user_id",
        "interval_min",
        "default_interval_min",
        "effective_interval_min"
      ]
    },
    "WorkflowNotificationPreferencePatch": {
      "type": "object",
      "description": "본인 업무별 간격 변경. null이면 재설정 행을 제거하고 개인 기본값 사용.",
      "properties": {
        "interval_min": {
          "anyOf": [
            {
              "type": "integer",
              "minimum": 5,
              "maximum": 120,
              "description": "인증된 수신자 본인의 업무별 반복 알림 간격(분). null은 개인 기본값으로 복귀."
            },
            {
              "type": "null"
            }
          ],
          "description": "인증된 수신자 본인의 업무별 반복 알림 간격(분). null은 개인 기본값으로 복귀."
        }
      },
      "additionalProperties": false,
      "required": [
        "interval_min"
      ]
    },
    "BackupPreservationInput": {
      "type": "object",
      "description": "검증 PDF 단독 보존 선택. 해당 버전의 복구 경고 종료만 요청.",
      "properties": {
        "choice": {
          "type": "string",
          "enum": [
            "pdf_only"
          ],
          "description": "pdf_only=PDF만 보존하고 예정 삭제 수용"
        },
        "confirmed": {
          "type": "boolean",
          "const": true,
          "description": "복원 제한과 예정 삭제를 확인함"
        }
      },
      "additionalProperties": false,
      "required": [
        "choice",
        "confirmed"
      ]
    },
    "BackupPreservationChoice": {
      "type": "object",
      "description": "버전별 PDF 보존 선택 기록. 외부 사본 삭제·서버 즉시 삭제·기한 연장 없음.",
      "properties": {
        "revision_id": {
          "type": "string",
          "format": "uuid",
          "description": "선택 버전 ID"
        },
        "choice": {
          "type": "string",
          "enum": [
            "pdf_only"
          ],
          "description": "선택 결과"
        },
        "chosen_at": {
          "type": "string",
          "format": "date-time",
          "description": "확정 시각"
        }
      },
      "additionalProperties": false,
      "required": [
        "revision_id",
        "choice",
        "chosen_at"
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
    "ValueStatus": {
      "type": "string",
      "enum": [
        "available",
        "not_observed",
        "missing",
        "not_applicable",
        "conflict",
        "insufficient_sample",
        "rule_unconfirmed",
        "unsupported"
      ]
    },
    "Fact": {
      "type": "object",
      "properties": {
        "value": {
          "type": [
            "string",
            "integer",
            "boolean",
            "null"
          ]
        },
        "unit": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        },
        "status": {
          "$ref": "#/components/schemas/ValueStatus"
        },
        "verification": {
          "type": "string",
          "enum": [
            "raw_computed",
            "aggregate_reconciled",
            "source_quoted",
            "system_verified",
            "scenario"
          ]
        },
        "evidence_ids": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Key"
          },
          "maxItems": 1000,
          "uniqueItems": true
        }
      },
      "required": [
        "value",
        "unit",
        "status",
        "verification",
        "evidence_ids"
      ],
      "additionalProperties": false,
      "allOf": [
        {
          "if": {
            "properties": {
              "status": {
                "const": "available"
              }
            }
          },
          "then": {
            "properties": {
              "value": {
                "type": [
                  "string",
                  "integer",
                  "boolean"
                ]
              },
              "evidence_ids": {
                "minItems": 1
              }
            }
          },
          "else": {
            "properties": {
              "value": {
                "type": "null"
              }
            }
          }
        }
      ]
    },
    "InputRef": {
      "type": "object",
      "properties": {
        "kind": {
          "type": "string",
          "enum": [
            "document",
            "transcript"
          ]
        },
        "version_id": {
          "type": "string",
          "format": "uuid"
        },
        "extraction_version": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        },
        "locator": {
          "type": "string",
          "minLength": 1,
          "maxLength": 2048
        }
      },
      "required": [
        "kind",
        "version_id",
        "extraction_version",
        "locator"
      ],
      "additionalProperties": false
    },
    "Evidence": {
      "oneOf": [
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "direct"
            },
            "refs": {
              "type": "array",
              "items": {
                "$ref": "#/components/schemas/InputRef"
              },
              "maxItems": 100,
              "minItems": 1
            },
            "value_sha256": {
              "type": "string",
              "pattern": "^[a-f0-9]{64}$"
            }
          },
          "required": [
            "kind",
            "refs",
            "value_sha256"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "calculation"
            },
            "rule_key": {
              "$ref": "#/components/schemas/Key"
            },
            "rule_version": {
              "type": "integer",
              "minimum": 1,
              "maximum": 2147483647
            },
            "input_version_ids": {
              "type": "array",
              "items": {
                "type": "string",
                "format": "uuid"
              },
              "maxItems": 200,
              "minItems": 1,
              "uniqueItems": true
            },
            "input_digest": {
              "type": "string",
              "pattern": "^[a-f0-9]{64}$"
            },
            "scope": {
              "type": "object",
              "properties": {
                "start": {
                  "type": "string",
                  "format": "date-time"
                },
                "end": {
                  "type": "string",
                  "format": "date-time"
                },
                "timezone": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 200
                }
              },
              "required": [
                "start",
                "end",
                "timezone"
              ],
              "additionalProperties": false
            },
            "selection_digest": {
              "type": "string",
              "pattern": "^[a-f0-9]{64}$"
            },
            "counts": {
              "type": "object",
              "propertyNames": {
                "$ref": "#/components/schemas/Key"
              },
              "additionalProperties": {
                "type": "integer",
                "minimum": 0,
                "maximum": 9007199254740991
              },
              "maxProperties": 80
            },
            "numerator": {
              "anyOf": [
                {
                  "type": "string",
                  "pattern": "^-?(0|[1-9][0-9]{0,29})(\\.[0-9]{1,18})?$"
                },
                {
                  "type": "null"
                }
              ]
            },
            "denominator": {
              "anyOf": [
                {
                  "type": "string",
                  "pattern": "^-?(0|[1-9][0-9]{0,29})(\\.[0-9]{1,18})?$"
                },
                {
                  "type": "null"
                }
              ]
            },
            "normalizer_version": {
              "type": "string",
              "minLength": 1,
              "maxLength": 200
            },
            "selection_manifest_ref_id": {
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
            "rule_key",
            "rule_version",
            "input_version_ids",
            "input_digest",
            "scope",
            "selection_digest",
            "counts",
            "numerator",
            "denominator",
            "normalizer_version",
            "selection_manifest_ref_id"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "system"
            },
            "field": {
              "$ref": "#/components/schemas/Key"
            },
            "snapshot_sha256": {
              "type": "string",
              "pattern": "^[a-f0-9]{64}$"
            }
          },
          "required": [
            "kind",
            "field",
            "snapshot_sha256"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "sample"
            },
            "label": {
              "type": "string",
              "minLength": 1,
              "maxLength": 200
            }
          },
          "required": [
            "kind",
            "label"
          ],
          "additionalProperties": false
        }
      ]
    },
    "FactRowSet": {
      "type": "object",
      "properties": {
        "order": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Key"
          },
          "maxItems": 1000,
          "uniqueItems": true
        },
        "rows": {
          "type": "object",
          "propertyNames": {
            "$ref": "#/components/schemas/Key"
          },
          "additionalProperties": {
            "type": "object",
            "propertyNames": {
              "$ref": "#/components/schemas/Key"
            },
            "additionalProperties": {
              "$ref": "#/components/schemas/Fact"
            },
            "maxProperties": 100
          },
          "maxProperties": 1000
        }
      },
      "required": [
        "order",
        "rows"
      ],
      "additionalProperties": false
    },
    "AuthoredRowSet": {
      "type": "object",
      "properties": {
        "order": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Key"
          },
          "maxItems": 3000,
          "uniqueItems": true
        },
        "rows": {
          "type": "object",
          "propertyNames": {
            "$ref": "#/components/schemas/Key"
          },
          "additionalProperties": {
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
            "maxProperties": 100
          },
          "maxProperties": 3000
        }
      },
      "required": [
        "order",
        "rows"
      ],
      "additionalProperties": false
    },
    "Facts": {
      "type": "object",
      "propertyNames": {
        "$ref": "#/components/schemas/Key"
      },
      "additionalProperties": {
        "oneOf": [
          {
            "$ref": "#/components/schemas/Fact"
          },
          {
            "$ref": "#/components/schemas/FactRowSet"
          }
        ]
      },
      "maxProperties": 1000
    },
    "Authored": {
      "type": "object",
      "propertyNames": {
        "$ref": "#/components/schemas/Key"
      },
      "additionalProperties": {
        "oneOf": [
          {
            "type": [
              "string",
              "integer",
              "boolean",
              "null"
            ]
          },
          {
            "$ref": "#/components/schemas/AuthoredRowSet"
          }
        ]
      },
      "maxProperties": 1000
    },
    "AuthoredEvidence": {
      "type": "object",
      "propertyNames": {
        "$ref": "#/components/schemas/Key"
      },
      "additionalProperties": {
        "type": "array",
        "items": {
          "$ref": "#/components/schemas/Key"
        },
        "maxItems": 1000,
        "uniqueItems": true
      },
      "maxProperties": 1000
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
        },
        "border_bottom_space_before_pt": {
          "type": "number",
          "minimum": 0,
          "maximum": 36,
          "description": "문단 아래쪽 구분선 위에 두는 내부 간격(pt). space_after_pt는 구분선 아래 외부 간격으로 유지한다."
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
    "StyleTarget": {
      "oneOf": [
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "block"
            },
            "block_id": {
              "$ref": "#/components/schemas/Key"
            }
          },
          "required": [
            "kind",
            "block_id"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "table"
            },
            "table_id": {
              "$ref": "#/components/schemas/Key"
            }
          },
          "required": [
            "kind",
            "table_id"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "row"
            },
            "table_id": {
              "$ref": "#/components/schemas/Key"
            },
            "row_id": {
              "$ref": "#/components/schemas/Key"
            }
          },
          "required": [
            "kind",
            "table_id",
            "row_id"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "column"
            },
            "table_id": {
              "$ref": "#/components/schemas/Key"
            },
            "column_id": {
              "$ref": "#/components/schemas/Key"
            }
          },
          "required": [
            "kind",
            "table_id",
            "column_id"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "cell"
            },
            "table_id": {
              "$ref": "#/components/schemas/Key"
            },
            "row_id": {
              "$ref": "#/components/schemas/Key"
            },
            "column_id": {
              "$ref": "#/components/schemas/Key"
            }
          },
          "required": [
            "kind",
            "table_id",
            "row_id",
            "column_id"
          ],
          "additionalProperties": false
        }
      ]
    },
    "TablePatch": {
      "type": "object",
      "properties": {
        "table_id": {
          "$ref": "#/components/schemas/Key"
        },
        "row_order": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Key"
          },
          "maxItems": 1000,
          "uniqueItems": true
        },
        "column_order": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Key"
          },
          "maxItems": 1000,
          "uniqueItems": true
        },
        "added_row_ids": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Key"
          },
          "maxItems": 1000,
          "uniqueItems": true
        },
        "added_columns": {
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
          "maxItems": 32
        },
        "custom_cells": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "row_id": {
                "$ref": "#/components/schemas/Key"
              },
              "column_id": {
                "$ref": "#/components/schemas/Key"
              },
              "authored_field_id": {
                "$ref": "#/components/schemas/Key"
              }
            },
            "required": [
              "row_id",
              "column_id",
              "authored_field_id"
            ],
            "additionalProperties": false
          },
          "maxItems": 16000
        }
      },
      "required": [
        "table_id",
        "row_order",
        "column_order",
        "added_row_ids",
        "added_columns",
        "custom_cells"
      ],
      "additionalProperties": false
    },
    "LayoutPatch": {
      "type": "object",
      "properties": {
        "block_order": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Key"
          },
          "maxItems": 1000,
          "uniqueItems": true
        },
        "hidden_block_ids": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Key"
          },
          "maxItems": 1000,
          "uniqueItems": true
        },
        "tables": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/TablePatch"
          },
          "maxItems": 200
        },
        "styles": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "target": {
                "$ref": "#/components/schemas/StyleTarget"
              },
              "style": {
                "$ref": "#/components/schemas/Style"
              }
            },
            "required": [
              "target",
              "style"
            ],
            "additionalProperties": false
          },
          "maxItems": 4000
        }
      },
      "required": [
        "block_order",
        "hidden_block_ids",
        "tables",
        "styles"
      ],
      "additionalProperties": false
    },
    "FlowContent": {
      "type": "object",
      "properties": {
        "facts": {
          "$ref": "#/components/schemas/Facts"
        },
        "authored": {
          "$ref": "#/components/schemas/Authored"
        },
        "provenance": {
          "type": "object",
          "propertyNames": {
            "$ref": "#/components/schemas/Key"
          },
          "additionalProperties": {
            "$ref": "#/components/schemas/Evidence"
          },
          "maxProperties": 10000
        },
        "authored_evidence": {
          "$ref": "#/components/schemas/AuthoredEvidence"
        }
      },
      "required": [
        "facts",
        "authored",
        "provenance",
        "authored_evidence"
      ],
      "additionalProperties": false
    },
    "TemplateDataV2": {
      "type": "object",
      "properties": {
        "body_format": {
          "const": "template_data_v2"
        },
        "data": {
          "$ref": "#/components/schemas/FlowContent"
        },
        "layout_patch": {
          "$ref": "#/components/schemas/LayoutPatch"
        },
        "followups": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Followup"
          },
          "maxItems": 100
        }
      },
      "required": [
        "body_format",
        "data",
        "layout_patch",
        "followups"
      ],
      "additionalProperties": false
    },
    "EditableBodyV2": {
      "type": "object",
      "properties": {
        "body_format": {
          "const": "template_data_v2"
        },
        "authored": {
          "$ref": "#/components/schemas/Authored"
        },
        "authored_evidence": {
          "$ref": "#/components/schemas/AuthoredEvidence"
        },
        "layout_patch": {
          "$ref": "#/components/schemas/LayoutPatch"
        },
        "followups": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Followup"
          },
          "maxItems": 100
        }
      },
      "required": [
        "body_format",
        "authored",
        "authored_evidence",
        "layout_patch",
        "followups"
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
    "InputRoleMapping": {
      "type": "object",
      "properties": {
        "role_id": {
          "$ref": "#/components/schemas/Key",
          "description": "고정 양식 버전의 입력 역할 ID"
        },
        "source_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uuid"
          },
          "minItems": 1,
          "maxItems": 20,
          "uniqueItems": true,
          "description": "시작 요청 또는 일정 기본값에 등록된 자동 수집 출처 중 이 역할에 사용할 출처"
        },
        "title_query": {
          "type": "string",
          "maxLength": 200,
          "description": "역할별 제목 부분 일치 검색 조건. 대소문자를 구분하지 않으며 빈 문자열은 해당 출처 범위 전체를 뜻한다."
        }
      },
      "required": [
        "role_id",
        "source_ids",
        "title_query"
      ],
      "additionalProperties": false,
      "description": "자동 수집 역할 매핑. 같은 role_id 중복은 거절하고, 검색 결과가 유효 후보 하나일 때만 자동 연결한다."
    },
    "InputRole": {
      "type": "object",
      "properties": {
        "id": {
          "$ref": "#/components/schemas/Key"
        },
        "display_name": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200,
          "description": "양식 작성자가 지정한 입력 역할 표시명. 생략하면 안정 role id를 표시한다."
        },
        "guidance": {
          "type": "string",
          "maxLength": 2000,
          "description": "역할에 연결할 자료와 입력 기준에 대한 양식 작성자의 안내. 생략하면 안내를 표시하지 않는다."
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
      "additionalProperties": false,
      "description": "양식 작성자가 버전마다 정의하는 입력 역할. display_name과 guidance는 선택 필드이며 생략 시 각각 role id 표시와 안내 숨김을 적용한다. required는 작성자만 설정하며 해당 역할이 계산 필수 의존성이면 true여야 한다."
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
    "Filter": {
      "type": "object",
      "properties": {
        "column": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        },
        "operator": {
          "type": "string",
          "enum": [
            "eq",
            "ne",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null",
            "not_null"
          ]
        },
        "value": {
          "oneOf": [
            {
              "type": [
                "string",
                "integer",
                "boolean",
                "null"
              ]
            },
            {
              "type": "array",
              "items": {
                "type": [
                  "string",
                  "integer",
                  "boolean",
                  "null"
                ]
              },
              "maxItems": 100
            }
          ]
        }
      },
      "required": [
        "column",
        "operator",
        "value"
      ],
      "additionalProperties": false
    },
    "RuleTest": {
      "type": "object",
      "properties": {
        "case_id": {
          "$ref": "#/components/schemas/Key"
        },
        "inputs": {
          "type": "object"
        },
        "expected": {
          "type": "object"
        }
      },
      "required": [
        "case_id",
        "inputs",
        "expected"
      ],
      "additionalProperties": false
    },
    "RuleStep": {
      "oneOf": [
        {
          "type": "object",
          "properties": {
            "id": {
              "$ref": "#/components/schemas/Key"
            },
            "op": {
              "const": "select"
            },
            "role_id": {
              "$ref": "#/components/schemas/Key"
            },
            "period": {
              "type": "string",
              "enum": [
                "report_period",
                "all"
              ]
            },
            "filters": {
              "type": "array",
              "items": {
                "$ref": "#/components/schemas/Filter"
              },
              "maxItems": 32
            }
          },
          "required": [
            "id",
            "op",
            "role_id",
            "period",
            "filters"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "id": {
              "$ref": "#/components/schemas/Key"
            },
            "op": {
              "const": "aggregate"
            },
            "input_id": {
              "$ref": "#/components/schemas/Key"
            },
            "function": {
              "type": "string",
              "enum": [
                "count",
                "count_distinct",
                "sum",
                "mean",
                "min",
                "max"
              ]
            },
            "column": {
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
            "group_by": {
              "type": "array",
              "items": {
                "type": "string",
                "minLength": 1,
                "maxLength": 200
              },
              "maxItems": 8,
              "uniqueItems": true
            },
            "null_policy": {
              "type": "string",
              "enum": [
                "reject",
                "exclude"
              ]
            },
            "unit": {
              "type": "string",
              "minLength": 1,
              "maxLength": 200
            }
          },
          "required": [
            "id",
            "op",
            "input_id",
            "function",
            "column",
            "group_by",
            "null_policy",
            "unit"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "id": {
              "$ref": "#/components/schemas/Key"
            },
            "op": {
              "const": "ratio_percent"
            },
            "numerator_id": {
              "$ref": "#/components/schemas/Key"
            },
            "denominator_id": {
              "$ref": "#/components/schemas/Key"
            },
            "unit": {
              "const": "percent"
            }
          },
          "required": [
            "id",
            "op",
            "numerator_id",
            "denominator_id",
            "unit"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "id": {
              "$ref": "#/components/schemas/Key"
            },
            "op": {
              "const": "difference"
            },
            "left_id": {
              "$ref": "#/components/schemas/Key"
            },
            "right_id": {
              "$ref": "#/components/schemas/Key"
            },
            "unit": {
              "type": "string",
              "minLength": 1,
              "maxLength": 200
            }
          },
          "required": [
            "id",
            "op",
            "left_id",
            "right_id",
            "unit"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "id": {
              "$ref": "#/components/schemas/Key"
            },
            "op": {
              "const": "direct_value"
            },
            "input_id": {
              "$ref": "#/components/schemas/Key"
            },
            "column": {
              "type": "string",
              "minLength": 1,
              "maxLength": 200
            },
            "unit": {
              "type": "string",
              "minLength": 1,
              "maxLength": 200
            }
          },
          "required": [
            "id",
            "op",
            "input_id",
            "column",
            "unit"
          ],
          "additionalProperties": false
        }
      ]
    },
    "CalculationPlan": {
      "oneOf": [
        {
          "type": "object",
          "properties": {
            "mode": {
              "const": "none"
            },
            "input_roles": {
              "type": "array",
              "items": {
                "$ref": "#/components/schemas/InputRole"
              },
              "maxItems": 16
            },
            "outputs": {
              "type": "array",
              "items": {
                "$ref": "#/components/schemas/Key"
              },
              "maxItems": 100,
              "uniqueItems": true
            }
          },
          "required": [
            "mode",
            "input_roles",
            "outputs"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "mode": {
              "const": "domain"
            },
            "module_key": {
              "$ref": "#/components/schemas/Key"
            },
            "rule_version": {
              "type": "integer",
              "minimum": 1,
              "maximum": 2147483647
            },
            "input_roles": {
              "type": "array",
              "items": {
                "$ref": "#/components/schemas/InputRole"
              },
              "maxItems": 16,
              "minItems": 1
            },
            "outputs": {
              "type": "array",
              "items": {
                "$ref": "#/components/schemas/Key"
              },
              "maxItems": 100,
              "minItems": 1,
              "uniqueItems": true
            },
            "parameters": {
              "type": "object",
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
            "tests": {
              "type": "array",
              "items": {
                "$ref": "#/components/schemas/RuleTest"
              },
              "maxItems": 100
            }
          },
          "required": [
            "mode",
            "module_key",
            "rule_version",
            "input_roles",
            "outputs",
            "parameters",
            "tests"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "mode": {
              "const": "declarative"
            },
            "rule_version": {
              "type": "integer",
              "minimum": 1,
              "maximum": 2147483647
            },
            "input_roles": {
              "type": "array",
              "items": {
                "$ref": "#/components/schemas/InputRole"
              },
              "maxItems": 16,
              "minItems": 1
            },
            "steps": {
              "type": "array",
              "items": {
                "$ref": "#/components/schemas/RuleStep"
              },
              "maxItems": 100,
              "minItems": 1
            },
            "outputs": {
              "type": "object",
              "propertyNames": {
                "$ref": "#/components/schemas/Key"
              },
              "additionalProperties": {
                "$ref": "#/components/schemas/Key"
              },
              "maxProperties": 100
            },
            "precision": {
              "type": "object",
              "properties": {
                "scale": {
                  "type": "integer",
                  "minimum": 0,
                  "maximum": 18
                },
                "rounding": {
                  "type": "string",
                  "enum": [
                    "half_even",
                    "half_up"
                  ]
                }
              },
              "required": [
                "scale",
                "rounding"
              ],
              "additionalProperties": false
            },
            "tests": {
              "type": "array",
              "items": {
                "$ref": "#/components/schemas/RuleTest"
              },
              "maxItems": 100,
              "minItems": 2
            }
          },
          "required": [
            "mode",
            "rule_version",
            "input_roles",
            "steps",
            "outputs",
            "precision",
            "tests"
          ],
          "additionalProperties": false
        }
      ]
    },
    "InlineSchema": {
      "type": "object",
      "description": "JSON Schema 2020-12. Inline only; no $ref/$dynamicRef, bounded depth/size and keyword allowlist. Semantic validation separate."
    },
    "SampleData": {
      "type": "object",
      "properties": {
        "facts": {
          "$ref": "#/components/schemas/Facts"
        },
        "authored": {
          "$ref": "#/components/schemas/Authored"
        },
        "label": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        }
      },
      "required": [
        "facts",
        "authored",
        "label"
      ],
      "additionalProperties": false
    },
    "TemplateDefinition": {
      "type": "object",
      "properties": {
        "definition_format": {
          "const": "flow_v2"
        },
        "template_key": {
          "$ref": "#/components/schemas/Key"
        },
        "title": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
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
        "facts_schema": {
          "$ref": "#/components/schemas/InlineSchema"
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
        "writing_guide": {
          "type": "string",
          "minLength": 1,
          "maxLength": 50000
        },
        "calculation_plan": {
          "$ref": "#/components/schemas/CalculationPlan"
        },
        "document_spec": {
          "$ref": "#/components/schemas/DocumentSpec"
        },
        "sample_data": {
          "$ref": "#/components/schemas/SampleData"
        },
        "asset_keys": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Key"
          },
          "maxItems": 1000,
          "uniqueItems": true
        },
        "render_spec": {
          "type": "object",
          "properties": {
            "renderer_key": {
              "$ref": "#/components/schemas/Key"
            },
            "font_manifest_sha256": {
              "anyOf": [
                {
                  "type": "string",
                  "pattern": "^[a-f0-9]{64}$"
                },
                {
                  "type": "null"
                }
              ]
            },
            "layout_version": {
              "type": "integer",
              "minimum": 1,
              "maximum": 2147483647
            }
          },
          "required": [
            "renderer_key",
            "font_manifest_sha256",
            "layout_version"
          ],
          "additionalProperties": false
        },
        "source_definition_digest": {
          "anyOf": [
            {
              "type": "string",
              "pattern": "^[a-f0-9]{64}$"
            },
            {
              "type": "null"
            }
          ]
        },
        "scope_schema": {
          "$ref": "#/components/schemas/InlineSchema"
        }
      },
      "required": [
        "definition_format",
        "template_key",
        "title",
        "catalog_visibility",
        "owner",
        "facts_schema",
        "authored_schema",
        "fields",
        "writing_guide",
        "calculation_plan",
        "document_spec",
        "sample_data",
        "asset_keys",
        "render_spec",
        "source_definition_digest",
        "scope_schema"
      ],
      "additionalProperties": false
    },
    "BoundCell": {
      "type": "object",
      "properties": {
        "row_id": {
          "$ref": "#/components/schemas/Key"
        },
        "column_id": {
          "$ref": "#/components/schemas/Key"
        },
        "text": {
          "type": "string",
          "maxLength": 20000
        },
        "fact_prefix": {
          "type": "object",
          "properties": {
            "text": {
              "type": "string",
              "maxLength": 20032
            },
            "evidence_ids": {
              "type": "array",
              "items": {
                "$ref": "#/components/schemas/Key"
              },
              "maxItems": 1000,
              "uniqueItems": true
            }
          },
          "required": [
            "text",
            "evidence_ids"
          ],
          "additionalProperties": false,
          "description": "Readonly factual text, including its explicit separator, before the cell's authored text. Render both parts in the same cell and paragraph flow. Only the authored body uses edit_target; the prefix is never editable."
        },
        "role": {
          "type": "string",
          "enum": [
            "authored",
            "fact",
            "fixed"
          ]
        },
        "editable": {
          "type": "boolean"
        },
        "style": {
          "$ref": "#/components/schemas/Style"
        },
        "evidence_ids": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Key"
          },
          "maxItems": 1000,
          "uniqueItems": true
        },
        "edit_target": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/EditTarget"
            },
            {
              "type": "null"
            }
          ]
        }
      },
      "required": [
        "row_id",
        "column_id",
        "text",
        "role",
        "editable",
        "style",
        "evidence_ids",
        "edit_target"
      ],
      "additionalProperties": false
    },
    "BoundBlock": {
      "type": "object",
      "properties": {
        "id": {
          "$ref": "#/components/schemas/Key"
        },
        "kind": {
          "type": "string",
          "enum": [
            "fixed",
            "field",
            "table",
            "chart",
            "repeat",
            "image"
          ]
        },
        "visibility_group": {
          "$ref": "#/components/schemas/Key"
        },
        "title": {
          "type": "string",
          "maxLength": 20000
        },
        "text": {
          "type": "string",
          "maxLength": 20000
        },
        "editable": {
          "type": "boolean"
        },
        "style": {
          "$ref": "#/components/schemas/Style"
        },
        "columns": {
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
          "maxItems": 32
        },
        "row_ids": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Key"
          },
          "maxItems": 1000,
          "uniqueItems": true
        },
        "row_separators": {
          "type": "array",
          "maxItems": 1000,
          "description": "선언된 행 그룹이 바뀌는 표시 행의 위쪽 구분선. 서버가 잠긴 사실과 현재 행 순서로 계산한다.",
          "items": {
            "type": "object",
            "required": [
              "row_id",
              "color",
              "width_pt"
            ],
            "properties": {
              "row_id": {
                "$ref": "#/components/schemas/Key"
              },
              "color": {
                "type": "string",
                "pattern": "^#[0-9A-Fa-f]{6}$"
              },
              "width_pt": {
                "type": "number",
                "minimum": 0,
                "maximum": 3
              }
            },
            "additionalProperties": false
          }
        },
        "cells": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/BoundCell"
          },
          "maxItems": 16000
        },
        "points": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "id": {
                "$ref": "#/components/schemas/Key"
              },
              "x": {
                "type": [
                  "string",
                  "integer",
                  "boolean",
                  "null"
                ]
              },
              "ys": {
                "type": "array",
                "items": {
                  "anyOf": [
                    {
                      "type": "string",
                      "pattern": "^-?(0|[1-9][0-9]{0,29})(\\.[0-9]{1,30})?$"
                    },
                    {
                      "type": "null"
                    }
                  ]
                },
                "maxItems": 8
              },
              "size": {
                "anyOf": [
                  {
                    "type": "string",
                    "pattern": "^-?(0|[1-9][0-9]{0,29})(\\.[0-9]{1,30})?$"
                  },
                  {
                    "type": "null"
                  }
                ]
              },
              "series": {
                "anyOf": [
                  {
                    "type": "string",
                    "maxLength": 20000
                  },
                  {
                    "type": "null"
                  }
                ]
              },
              "label": {
                "type": [
                  "string",
                  "null"
                ],
                "maxLength": 20000
              },
              "secondary_label": {
                "type": [
                  "string",
                  "null"
                ],
                "maxLength": 20000
              },
              "observation_state": {
                "enum": [
                  "complete",
                  "partial",
                  null
                ],
                "description": "Readonlydata-support metadata; absentlegacy, nullunknown."
              },
              "observation_note": {
                "type": [
                  "string",
                  "null"
                ],
                "maxLength": 2000,
                "description": "Readonlydata-support annotation; absentlegacy, nullnonote."
              },
              "x_tick_priority": {
                "type": [
                  "boolean",
                  "null"
                ],
                "description": "Readonly explicit tick-priority metadata. True preserves the X tick; false/null do not force it. Absent legacy charts keep existing tick selection."
              }
            },
            "required": [
              "id",
              "x",
              "ys",
              "size",
              "series"
            ],
            "additionalProperties": false
          },
          "maxItems": 5000
        },
        "children": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/BoundBlock"
          },
          "maxItems": 100
        },
        "asset_key": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/Key"
            },
            {
              "type": "null"
            }
          ]
        },
        "evidence_ids": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Key"
          },
          "maxItems": 1000,
          "uniqueItems": true
        },
        "edit_target": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/EditTarget"
            },
            {
              "type": "null"
            }
          ]
        },
        "level": {
          "anyOf": [
            {
              "type": "string",
              "enum": [
                "heading",
                "paragraph",
                "metric",
                "caption"
              ]
            },
            {
              "type": "null"
            }
          ]
        },
        "chart_kind": {
          "anyOf": [
            {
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
        "series_labels": {
          "type": "array",
          "items": {
            "type": "string",
            "maxLength": 20000
          },
          "maxItems": 8
        },
        "repeat_header": {
          "type": "boolean"
        },
        "required_display": {
          "type": "boolean"
        },
        "asset_width_pct": {
          "anyOf": [
            {
              "type": "number",
              "exclusiveMinimum": 0,
              "maximum": 100
            },
            {
              "type": "null"
            }
          ]
        },
        "empty_policy": {
          "anyOf": [
            {
              "type": "string",
              "enum": [
                "empty_message",
                "hide"
              ]
            },
            {
              "type": "null"
            }
          ]
        },
        "content_role": {
          "type": "string",
          "enum": [
            "authored",
            "fact",
            "fixed"
          ],
          "description": "값의 출처와 편집 역할. 읽기 모드에서도 계산 및 원자료 값을 작성 문장과 구별한다."
        },
        "repeat_items": {
          "description": "반복 블록의 작성 행별 바인딩 블록. repeat에서는 이 배열이 행 경계의 원본이며 children은 빈 배열이다. 행 ID는 내부 식별용으로 지면에 표시하지 않는다. 반복 이외의 children은 기존 계약을 따른다.",
          "type": "array",
          "maxItems": 1000,
          "items": {
            "type": "object",
            "properties": {
              "id": {
                "$ref": "#/components/schemas/Key"
              },
              "blocks": {
                "type": "array",
                "items": {
                  "$ref": "#/components/schemas/BoundBlock"
                },
                "maxItems": 100
              }
            },
            "required": [
              "id",
              "blocks"
            ],
            "additionalProperties": false
          }
        },
        "chart_svg": {
          "type": "string",
          "maxLength": 2000000,
          "description": "Server-generated self-contained vector chart from the same Drawing used for PDF, after audience projection and original-layout sizing. Noto text is glyph paths. No scripts, external URLs or client-supplied SVG. Omitted for non-charts, empty charts and paginated inline_bars. This is derived response data, never an editable body field."
        },
        "source_block_id": {
          "$ref": "#/components/schemas/Key"
        },
        "repeat_block_id": {
          "$ref": "#/components/schemas/Key"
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
        }
      },
      "required": [
        "id",
        "kind",
        "visibility_group",
        "title",
        "text",
        "editable",
        "style",
        "columns",
        "row_ids",
        "cells",
        "points",
        "children",
        "asset_key",
        "evidence_ids",
        "edit_target",
        "level",
        "chart_kind",
        "x_label",
        "y_label",
        "series_labels",
        "repeat_header",
        "required_display",
        "asset_width_pct",
        "empty_policy"
      ],
      "additionalProperties": false
    },
    "BoundDocument": {
      "type": "object",
      "properties": {
        "template_version_id": {
          "type": "string",
          "format": "uuid"
        },
        "revision_id": {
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
        "document_digest": {
          "type": "string",
          "pattern": "^[a-f0-9]{64}$"
        },
        "audience_key": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        },
        "blocks": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/BoundBlock"
          },
          "maxItems": 500
        },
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
          "maxItems": 200
        },
        "print_layout": {
          "$ref": "#/components/schemas/PrintLayout"
        }
      },
      "required": [
        "template_version_id",
        "revision_id",
        "document_digest",
        "audience_key",
        "blocks",
        "page",
        "groups"
      ],
      "additionalProperties": false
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
    "RegistrationCreate": {
      "oneOf": [
        {
          "type": "object",
          "properties": {
            "source_upload_id": {
              "type": "string",
              "format": "uuid"
            },
            "title": {
              "type": "string",
              "minLength": 1,
              "maxLength": 200
            },
            "owner": {
              "$ref": "#/components/schemas/OwnerRef"
            },
            "previous_template_id": {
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
            "example_upload_ids": {
              "type": "array",
              "items": {
                "type": "string",
                "format": "uuid"
              },
              "maxItems": 3,
              "uniqueItems": true
            }
          },
          "required": [
            "source_upload_id",
            "title",
            "owner",
            "previous_template_id",
            "example_upload_ids"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "clone_from_template_id": {
              "type": "string",
              "format": "uuid"
            },
            "title": {
              "type": "string",
              "minLength": 1,
              "maxLength": 200
            },
            "owner": {
              "$ref": "#/components/schemas/OwnerRef"
            },
            "previous_template_id": {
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
            "example_upload_ids": {
              "type": "array",
              "items": {
                "type": "string",
                "format": "uuid"
              },
              "maxItems": 3,
              "uniqueItems": true
            },
            "confirm_company_copy": {
              "type": "boolean"
            }
          },
          "required": [
            "clone_from_template_id",
            "title",
            "owner",
            "previous_template_id",
            "example_upload_ids",
            "confirm_company_copy"
          ],
          "additionalProperties": false
        }
      ]
    },
    "RegistrationStatus": {
      "type": "string",
      "enum": [
        "draft",
        "analyzing",
        "needs_confirmation",
        "validating",
        "ready",
        "active",
        "failed",
        "cancelled",
        "expired"
      ]
    },
    "Registration": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid"
        },
        "owner": {
          "$ref": "#/components/schemas/OwnerRef"
        },
        "status": {
          "$ref": "#/components/schemas/RegistrationStatus"
        },
        "revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "candidate_digest": {
          "anyOf": [
            {
              "type": "string",
              "pattern": "^[a-f0-9]{64}$"
            },
            {
              "type": "null"
            }
          ]
        },
        "validated_digest": {
          "anyOf": [
            {
              "type": "string",
              "pattern": "^[a-f0-9]{64}$"
            },
            {
              "type": "null"
            }
          ]
        },
        "candidate": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/TemplateDefinition"
            },
            {
              "type": "null"
            }
          ]
        },
        "questions": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "id": {
                "$ref": "#/components/schemas/Key"
              },
              "field_id": {
                "$ref": "#/components/schemas/Key"
              },
              "prompt": {
                "type": "string",
                "maxLength": 20000
              },
              "options": {
                "type": "array",
                "items": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 200
                },
                "maxItems": 10
              },
              "required": {
                "type": "boolean"
              }
            },
            "required": [
              "id",
              "field_id",
              "prompt",
              "options",
              "required"
            ],
            "additionalProperties": false
          },
          "maxItems": 200
        },
        "answers": {
          "type": "object",
          "propertyNames": {
            "$ref": "#/components/schemas/Key"
          },
          "additionalProperties": {
            "type": "string",
            "maxLength": 20000
          },
          "maxProperties": 200
        },
        "issues": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "code": {
                "$ref": "#/components/schemas/Key"
              },
              "field_id": {
                "anyOf": [
                  {
                    "$ref": "#/components/schemas/Key"
                  },
                  {
                    "type": "null"
                  }
                ]
              },
              "message": {
                "type": "string",
                "maxLength": 20000
              },
              "blocking": {
                "type": "boolean"
              }
            },
            "required": [
              "code",
              "field_id",
              "message",
              "blocking"
            ],
            "additionalProperties": false
          },
          "maxItems": 200
        },
        "preview_file_ref_ids": {
          "type": "array",
          "items": {
            "type": "string",
            "format": "uuid"
          },
          "maxItems": 20
        },
        "active_template_id": {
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
        "job_id": {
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
        "expires_at": {
          "type": "string",
          "format": "date-time"
        }
      },
      "required": [
        "id",
        "owner",
        "status",
        "revision",
        "candidate_digest",
        "validated_digest",
        "candidate",
        "questions",
        "answers",
        "issues",
        "preview_file_ref_ids",
        "active_template_id",
        "job_id",
        "expires_at"
      ],
      "additionalProperties": false
    },
    "RegistrationUpdate": {
      "type": "object",
      "properties": {
        "expected_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "candidate": {
          "$ref": "#/components/schemas/TemplateDefinition"
        },
        "answers": {
          "type": "object",
          "propertyNames": {
            "$ref": "#/components/schemas/Key"
          },
          "additionalProperties": {
            "type": "string",
            "maxLength": 20000
          },
          "maxProperties": 200
        }
      },
      "required": [
        "expected_revision",
        "candidate",
        "answers"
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
    "RegistrationValidate": {
      "type": "object",
      "properties": {
        "expected_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "candidate_digest": {
          "type": "string",
          "pattern": "^[a-f0-9]{64}$"
        }
      },
      "required": [
        "expected_revision",
        "candidate_digest"
      ],
      "additionalProperties": false
    },
    "RegistrationActivate": {
      "type": "object",
      "properties": {
        "expected_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "validated_digest": {
          "type": "string",
          "pattern": "^[a-f0-9]{64}$"
        }
      },
      "required": [
        "expected_revision",
        "validated_digest"
      ],
      "additionalProperties": false
    },
    "PersonalFinalizeInput": {
      "type": "object",
      "properties": {
        "run_id": {
          "type": "string",
          "format": "uuid"
        },
        "expected_revision_id": {
          "type": "string",
          "format": "uuid"
        },
        "expected_state_version": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        }
      },
      "required": [
        "run_id",
        "expected_revision_id",
        "expected_state_version"
      ],
      "additionalProperties": false
    },
    "PersonalFinalization": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid"
        },
        "run_id": {
          "type": "string",
          "format": "uuid"
        },
        "revision_id": {
          "type": "string",
          "format": "uuid"
        },
        "finalized_by": {
          "type": "string",
          "format": "uuid"
        },
        "finalized_at": {
          "type": "string",
          "format": "date-time"
        },
        "snapshot_sha256": {
          "type": "string",
          "pattern": "^[a-f0-9]{64}$"
        }
      },
      "required": [
        "id",
        "run_id",
        "revision_id",
        "finalized_by",
        "finalized_at",
        "snapshot_sha256"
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
    "CompanyMembershipSet": {
      "type": "object",
      "properties": {
        "expected_company_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "expected_member_revision": {
          "anyOf": [
            {
              "type": "integer",
              "minimum": 1,
              "maximum": 2147483647
            },
            {
              "type": "null"
            }
          ]
        },
        "active": {
          "type": "boolean"
        },
        "is_admin": {
          "type": "boolean"
        }
      },
      "required": [
        "expected_company_revision",
        "expected_member_revision",
        "active",
        "is_admin"
      ],
      "additionalProperties": false
    },
    "CompanyLookupInput": {
      "type": "object",
      "properties": {
        "email": {
          "type": "string",
          "format": "email",
          "maxLength": 254
        }
      },
      "required": [
        "email"
      ],
      "additionalProperties": false
    },
    "CompanyLookupResult": {
      "type": "object",
      "properties": {
        "user_id": {
          "type": [
            "string",
            "null"
          ],
          "format": "uuid"
        },
        "membership": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/CompanyMember"
            },
            {
              "type": "null"
            }
          ]
        }
      },
      "required": [
        "user_id",
        "membership"
      ],
      "additionalProperties": false
    },
    "CompanyTeamCreate": {
      "type": "object",
      "properties": {
        "expected_company_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "name": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        },
        "initial_admin_id": {
          "type": "string",
          "format": "uuid"
        }
      },
      "required": [
        "expected_company_revision",
        "name",
        "initial_admin_id"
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
    "TeamMembershipSet": {
      "type": "object",
      "properties": {
        "expected_company_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "expected_org_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "active": {
          "type": "boolean"
        },
        "is_admin": {
          "type": "boolean"
        },
        "expected_active": {
          "type": "boolean"
        },
        "expected_is_admin": {
          "type": "boolean"
        }
      },
      "required": [
        "expected_company_revision",
        "expected_org_revision",
        "active",
        "is_admin",
        "expected_active",
        "expected_is_admin"
      ],
      "additionalProperties": false
    },
    "CompanyGrantSet": {
      "type": "object",
      "properties": {
        "expected_company_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "resource_kind": {
          "type": "string",
          "enum": [
            "document",
            "report",
            "template"
          ]
        },
        "resource_id": {
          "type": "string",
          "format": "uuid"
        },
        "user_id": {
          "type": "string",
          "format": "uuid"
        },
        "role": {
          "type": "string",
          "enum": [
            "reader",
            "editor",
            "manager"
          ]
        },
        "active": {
          "type": "boolean"
        }
      },
      "required": [
        "expected_company_revision",
        "resource_kind",
        "resource_id",
        "user_id",
        "role",
        "active"
      ],
      "additionalProperties": false
    },
    "CompanyGrant": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid"
        },
        "resource_kind": {
          "type": "string",
          "enum": [
            "document",
            "report",
            "template"
          ]
        },
        "resource_id": {
          "type": "string",
          "format": "uuid"
        },
        "user_id": {
          "type": "string",
          "format": "uuid"
        },
        "role": {
          "type": "string",
          "enum": [
            "reader",
            "editor",
            "manager"
          ]
        },
        "active": {
          "type": "boolean"
        }
      },
      "required": [
        "id",
        "resource_kind",
        "resource_id",
        "user_id",
        "role",
        "active"
      ],
      "additionalProperties": false
    },
    "CompanyWorkItem": {
      "type": "object",
      "properties": {
        "workflow_id": {
          "type": "string",
          "format": "uuid"
        },
        "report_id": {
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
        "run_id": {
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
        "title": {
          "type": "string",
          "maxLength": 20000
        },
        "status": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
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
        "state_version": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "expires_at": {
          "type": "string",
          "format": "date-time"
        }
      },
      "required": [
        "workflow_id",
        "report_id",
        "run_id",
        "title",
        "status",
        "org_id",
        "assignee_user_id",
        "state_version",
        "expires_at"
      ],
      "additionalProperties": false
    },
    "CompanyAsset": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid"
        },
        "kind": {
          "type": "string",
          "enum": [
            "document",
            "template",
            "report"
          ]
        },
        "title": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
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
        },
        "version_id": {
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
        "expires_at": {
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
        "access_state": {
          "type": "string",
          "enum": [
            "active",
            "inaccessible"
          ]
        }
      },
      "required": [
        "id",
        "kind",
        "title",
        "org_id",
        "version_id",
        "expires_at",
        "access_state"
      ],
      "additionalProperties": false
    },
    "CompanyUsage": {
      "type": "object",
      "properties": {
        "company_id": {
          "type": "string",
          "format": "uuid"
        },
        "as_of": {
          "type": "string",
          "format": "date-time"
        },
        "storage": {
          "type": "object",
          "properties": {
            "used_bytes": {
              "type": "integer",
              "minimum": 0,
              "maximum": 9007199254740991
            },
            "reserved_bytes": {
              "type": "integer",
              "minimum": 0,
              "maximum": 9007199254740991
            },
            "quota_bytes": {
              "type": "integer",
              "minimum": 0,
              "maximum": 9007199254740991
            }
          },
          "required": [
            "used_bytes",
            "reserved_bytes",
            "quota_bytes"
          ],
          "additionalProperties": false
        },
        "ai": {
          "type": "object",
          "description": "회사 owner 전체의 AI 사용량 합계다. 팀·직원별 비용 상세는 제공하지 않으며 확정 실비·예약·unknown 시도 수와 coverage를 구분한다.",
          "properties": {
            "start_at": {
              "type": "string",
              "format": "date-time"
            },
            "end_at": {
              "type": "string",
              "format": "date-time"
            },
            "confirmed_input_tokens": {
              "type": "integer",
              "minimum": 0
            },
            "confirmed_output_tokens": {
              "type": "integer",
              "minimum": 0
            },
            "confirmed_cost_microusd": {
              "type": "integer",
              "minimum": 0
            },
            "reserved_cost_microusd": {
              "type": "integer",
              "minimum": 0
            },
            "unknown_attempt_count": {
              "type": "integer",
              "minimum": 0
            },
            "coverage": {
              "type": "string",
              "enum": [
                "complete",
                "partial"
              ]
            }
          },
          "required": [
            "start_at",
            "end_at",
            "confirmed_input_tokens",
            "confirmed_output_tokens",
            "confirmed_cost_microusd",
            "reserved_cost_microusd",
            "unknown_attempt_count",
            "coverage"
          ],
          "additionalProperties": false
        }
      },
      "required": [
        "company_id",
        "as_of",
        "storage",
        "ai"
      ],
      "additionalProperties": false
    },
    "ResumeRunInput": {
      "type": "object",
      "properties": {
        "expected_state_version": {
          "type": "integer",
          "format": "int64",
          "minimum": 1
        },
        "expected_assignment_epoch": {
          "type": "integer",
          "format": "int64",
          "minimum": 1
        }
      },
      "required": [
        "expected_state_version",
        "expected_assignment_epoch"
      ],
      "additionalProperties": false
    },
    "ReassignInput": {
      "type": "object",
      "properties": {
        "expected_company_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "expected_state_version": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "assignee_user_id": {
          "type": "string",
          "format": "uuid"
        }
      },
      "required": [
        "expected_company_revision",
        "expected_state_version",
        "assignee_user_id"
      ],
      "additionalProperties": false
    },
    "CompanyScheduleReassign": {
      "type": "object",
      "properties": {
        "expected_company_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "expected_schedule_version": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "assignee_user_id": {
          "type": "string",
          "format": "uuid"
        }
      },
      "required": [
        "expected_company_revision",
        "expected_schedule_version",
        "assignee_user_id"
      ],
      "additionalProperties": false
    },
    "CompanyDocumentImport": {
      "type": "object",
      "properties": {
        "upload_id": {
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
        },
        "title": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        },
        "expected_company_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        }
      },
      "required": [
        "upload_id",
        "org_id",
        "title",
        "expected_company_revision"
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
          "maxItems": 1000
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
    "CompanyTeamList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/CompanyTeam"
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
    "CompanyWorkItemList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/CompanyWorkItem"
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
    "CompanyAssetList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/CompanyAsset"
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
    "CompanyGrantList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/CompanyGrant"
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
    "CompanyDocumentResult": {
      "type": "object",
      "properties": {
        "document_id": {
          "type": "string",
          "format": "uuid"
        },
        "version_id": {
          "type": "string",
          "format": "uuid"
        },
        "job_id": {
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
        "document_id",
        "version_id",
        "job_id"
      ],
      "additionalProperties": false
    },
    "CompanyAssetRef": {
      "type": "object",
      "properties": {
        "kind": {
          "type": "string",
          "enum": [
            "document",
            "report",
            "template"
          ]
        },
        "id": {
          "type": "string",
          "format": "uuid"
        }
      },
      "required": [
        "kind",
        "id"
      ],
      "additionalProperties": false
    },
    "CompanyAssetDeletePreview": {
      "type": "object",
      "properties": {
        "resource": {
          "$ref": "#/components/schemas/CompanyAssetRef"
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
        "affected_items": {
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
        "resource",
        "expected_company_revision",
        "impact_digest",
        "affected_items",
        "expires_at"
      ],
      "additionalProperties": false
    },
    "CompanyAssetDeleteConfirm": {
      "type": "object",
      "properties": {
        "resource": {
          "$ref": "#/components/schemas/CompanyAssetRef"
        },
        "expected_company_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "impact_digest": {
          "type": "string",
          "pattern": "^[a-f0-9]{64}$"
        }
      },
      "required": [
        "resource",
        "expected_company_revision",
        "impact_digest"
      ],
      "additionalProperties": false
    },
    "CompanyAssetDeletion": {
      "type": "object",
      "properties": {
        "deletion_id": {
          "type": "string",
          "format": "uuid"
        },
        "status": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        }
      },
      "required": [
        "deletion_id",
        "status"
      ],
      "additionalProperties": false
    },
    "CompanyCopyInput": {
      "type": "object",
      "properties": {
        "source_document_version_id": {
          "type": "string",
          "format": "uuid"
        },
        "expected_company_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "confirm_company_copy": {
          "const": true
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
        "source_document_version_id",
        "expected_company_revision",
        "confirm_company_copy",
        "org_id"
      ],
      "additionalProperties": false
    },
    "EditTarget": {
      "oneOf": [
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "field"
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
              "const": "row_cell"
            },
            "field_id": {
              "$ref": "#/components/schemas/Key"
            },
            "row_id": {
              "$ref": "#/components/schemas/Key"
            },
            "cell_field_id": {
              "$ref": "#/components/schemas/Key"
            }
          },
          "required": [
            "kind",
            "field_id",
            "row_id",
            "cell_field_id"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "kind": {
              "const": "custom_cell"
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
        }
      ]
    },
    "CompanyTeamAttach": {
      "type": "object",
      "properties": {
        "expected_company_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "org_id": {
          "type": "string",
          "format": "uuid"
        },
        "expected_org_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        }
      },
      "required": [
        "expected_company_revision",
        "org_id",
        "expected_org_revision"
      ],
      "additionalProperties": false
    },
    "CompanyTeamRetire": {
      "type": "object",
      "properties": {
        "expected_company_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "expected_org_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        }
      },
      "required": [
        "expected_company_revision",
        "expected_org_revision"
      ],
      "additionalProperties": false
    },
    "RevisionForkInput": {
      "type": "object",
      "properties": {
        "revision_id": {
          "type": "string",
          "format": "uuid"
        },
        "title": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        },
        "owner": {
          "$ref": "#/components/schemas/OwnerRef"
        },
        "expected_revision_id": {
          "type": "string",
          "format": "uuid"
        },
        "confirm_company_copy": {
          "type": "boolean"
        }
      },
      "required": [
        "revision_id",
        "title",
        "owner",
        "expected_revision_id",
        "confirm_company_copy"
      ],
      "additionalProperties": false
    },
    "TemplateVersionSummary": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid"
        },
        "template_key": {
          "$ref": "#/components/schemas/Key"
        },
        "version": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "title": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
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
        "enabled": {
          "type": "boolean"
        },
        "definition_digest": {
          "anyOf": [
            {
              "type": "string",
              "pattern": "^[a-f0-9]{64}$"
            },
            {
              "type": "null"
            }
          ]
        }
      },
      "required": [
        "id",
        "template_key",
        "version",
        "title",
        "definition_format",
        "catalog_visibility",
        "owner",
        "enabled",
        "definition_digest"
      ],
      "additionalProperties": false
    },
    "TemplateVersionEnable": {
      "type": "object",
      "properties": {
        "expected_definition_digest": {
          "type": "string",
          "pattern": "^[a-f0-9]{64}$"
        },
        "enabled": {
          "type": "boolean"
        }
      },
      "required": [
        "expected_definition_digest",
        "enabled"
      ],
      "additionalProperties": false
    },
    "OwnerBackupImport": {
      "type": "object",
      "properties": {
        "owner": {
          "$ref": "#/components/schemas/OwnerRef"
        },
        "pdf_upload_id": {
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
        "json_upload_id": {
          "type": "string",
          "format": "uuid"
        },
        "manifest_upload_id": {
          "type": "string",
          "format": "uuid"
        },
        "conflict_choice": {
          "type": "string",
          "enum": [
            "use_imported",
            "keep_existing"
          ]
        }
      },
      "required": [
        "owner",
        "pdf_upload_id",
        "json_upload_id",
        "manifest_upload_id",
        "conflict_choice"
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
    "OwnerBackupResult": {
      "type": "object",
      "properties": {
        "revision_id": {
          "type": "string",
          "format": "uuid"
        },
        "job_id": {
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
        "restored": {
          "type": "boolean"
        }
      },
      "required": [
        "revision_id",
        "job_id",
        "restored"
      ],
      "additionalProperties": false
    },
    "TemplateRegistrationList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Registration"
          },
          "maxItems": 200
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string",
              "minLength": 1,
              "maxLength": 2048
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
    "CompanyRename": {
      "type": "object",
      "properties": {
        "expected_company_revision": {
          "type": "integer",
          "minimum": 1,
          "maximum": 2147483647
        },
        "name": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200
        }
      },
      "required": [
        "expected_company_revision",
        "name"
      ],
      "additionalProperties": false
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
    "MyCompanyList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/MyCompany"
          },
          "maxItems": 200
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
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
    "CompanyWorkSummary": {
      "type": "object",
      "properties": {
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
        },
        "as_of": {
          "type": "string",
          "format": "date-time"
        },
        "start_at": {
          "type": "string",
          "format": "date-time"
        },
        "end_at": {
          "type": "string",
          "format": "date-time"
        },
        "counts_by_status": {
          "type": "object",
          "additionalProperties": {
            "type": "integer",
            "minimum": 0
          }
        }
      },
      "required": [
        "company_id",
        "org_id",
        "as_of",
        "start_at",
        "end_at",
        "counts_by_status"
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
    "CompanyScheduleSummary": {
      "type": "object",
      "properties": {
        "schedule_id": {
          "type": "string",
          "format": "uuid"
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
        "schedule_version": {
          "type": "integer",
          "minimum": 1
        },
        "enabled": {
          "type": "boolean"
        },
        "status": {
          "type": "string",
          "enum": [
            "paused",
            "active",
            "ended"
          ]
        }
      },
      "required": [
        "schedule_id",
        "assignee_user_id",
        "schedule_version",
        "enabled",
        "status"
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
    "PrintLayout": {
      "type": "object",
      "properties": {
        "version": {
          "const": 1
        },
        "page": {
          "type": "object",
          "properties": {
            "width_pt": {
              "type": "number",
              "minimum": 200,
              "maximum": 1440
            },
            "height_pt": {
              "type": "number",
              "minimum": 200,
              "maximum": 1440
            },
            "margin_top_pt": {
              "type": "number",
              "minimum": 8,
              "maximum": 160
            },
            "margin_right_pt": {
              "type": "number",
              "minimum": 8,
              "maximum": 160
            },
            "margin_bottom_pt": {
              "type": "number",
              "minimum": 8,
              "maximum": 160
            },
            "margin_left_pt": {
              "type": "number",
              "minimum": 8,
              "maximum": 160
            }
          },
          "additionalProperties": false
        },
        "theme": {
          "type": "object",
          "properties": {
            "accent": {
              "type": "string",
              "pattern": "^#[0-9A-Fa-f]{6}$"
            },
            "foreground": {
              "type": "string",
              "pattern": "^#[0-9A-Fa-f]{6}$"
            },
            "muted": {
              "type": "string",
              "pattern": "^#[0-9A-Fa-f]{6}$"
            },
            "default_font_size_pt": {
              "type": "number",
              "minimum": 6,
              "maximum": 18
            },
            "body_line_height": {
              "type": "number",
              "minimum": 1,
              "maximum": 2.5
            },
            "title_size_pt": {
              "type": "number",
              "minimum": 12,
              "maximum": 48
            },
            "accent_band_height_pt": {
              "type": "number",
              "minimum": 0,
              "maximum": 24
            }
          },
          "additionalProperties": false
        },
        "header_text": {
          "type": "string",
          "maxLength": 120
        },
        "kicker": {
          "type": "string",
          "maxLength": 120
        },
        "footer_text": {
          "type": "string",
          "maxLength": 120
        },
        "rows": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "gap_pt": {
                "type": "number",
                "minimum": 0,
                "maximum": 48
              },
              "regions": {
                "type": "array",
                "items": {
                  "type": "object",
                  "properties": {
                    "width_pct": {
                      "type": "number",
                      "minimum": 1,
                      "maximum": 100
                    },
                    "block_ids": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/Key"
                      },
                      "minItems": 1,
                      "maxItems": 128,
                      "uniqueItems": true
                    },
                    "background": {
                      "type": "string",
                      "pattern": "^#[0-9A-Fa-f]{6}$"
                    },
                    "padding_pt": {
                      "type": "number",
                      "minimum": 0,
                      "maximum": 32
                    },
                    "label": {
                      "type": "string",
                      "maxLength": 120
                    },
                    "label_style": {
                      "$ref": "#/components/schemas/Style"
                    },
                    "band": {
                      "type": "boolean"
                    },
                    "min_height_pt": {
                      "type": "number",
                      "minimum": 0,
                      "maximum": 700,
                      "description": "첫 지면에서 확보하는 최소 높이. 긴 내용은 계속 흐르고 후속 페이지에 빈 공간을 강제하지 않는다."
                    },
                    "border_color": {
                      "type": "string",
                      "pattern": "^#[0-9A-Fa-f]{6}$"
                    },
                    "left_rule_color": {
                      "type": "string",
                      "pattern": "^#[0-9A-Fa-f]{6}$"
                    },
                    "border_width_pt": {
                      "type": "number",
                      "minimum": 0,
                      "maximum": 4
                    },
                    "corner_radius_pt": {
                      "type": "number",
                      "minimum": 0,
                      "maximum": 32
                    },
                    "left_rule_width_pt": {
                      "type": "number",
                      "minimum": 0,
                      "maximum": 12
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
                    "flow": {
                      "type": "string",
                      "enum": [
                        "stack",
                        "inline"
                      ],
                      "default": "stack",
                      "description": "Inline composes declared fixed/field blocks in source order with natural wrapping. Their independent edit/fact roles remain; no tables, charts, images or repeats in an inline region."
                    },
                    "padding_x_pt": {
                      "type": "number",
                      "minimum": 0,
                      "maximum": 32,
                      "description": "Explicit horizontal region padding in points. Omitted uses padding_pt as before; padding_pt remains vertical padding. Does not modify table cell padding or fixed document ordering."
                    },
                    "inline_space_after_pt": {
                      "type": "number",
                      "minimum": 0,
                      "maximum": 36,
                      "description": "Optional terminal paragraph gap for flow=inline, in points. Overrides only the combined paragraph gap, which cannot be derived from individual inline segment margins. Default omission preserves the previous 5pt gap. Does not change fonts, leading or region padding."
                    },
                    "left_rule_height_pt": {
                      "type": "number",
                      "minimum": 1,
                      "maximum": 700,
                      "description": "선택적 좌측 강조선 높이(pt). 지정 시 본문 흐름과 독립적인 상단 기준 선을 그리며 영역 높이를 넘지 않는다. 미지정 시 기존 영역 전체 높이 선을 유지한다."
                    },
                    "left_rule_top_pt": {
                      "type": "number",
                      "minimum": 0,
                      "maximum": 700,
                      "description": "높이를 명시한 좌측 강조선의 영역 상단으로부터 거리(pt). 기본0. 본문이나 영역 크기를 변경하지 않는다. 높이 미지정 시 기존 전체 높이 선 정책을 따른다."
                    },
                    "stack_regions": {
                      "type": "array",
                      "minItems": 1,
                      "maxItems": 16,
                      "items": {
                        "$ref": "#/components/schemas/PrintStackRegion"
                      },
                      "description": "Optional independent child cards stacked inside this region. Parent block_ids must exactly equal child block IDs flattened in order. Empty conditional children reserve neither frame nor gap. Omitted preserves legacy region rendering."
                    },
                    "stack_gap_pt": {
                      "type": "number",
                      "minimum": 0,
                      "maximum": 80,
                      "description": "Vertical gap only between visible child cards; requires stack_regions. Default0. Does not set a page count or clip growing contents."
                    }
                  },
                  "required": [
                    "width_pct",
                    "block_ids"
                  ],
                  "additionalProperties": false
                },
                "minItems": 1,
                "maxItems": 4
              },
              "page_break_before": {
                "type": "boolean",
                "description": "원본의 다음 지면을 시작하는 행. 첫 표시 행에는 빈 지면을 추가하지 않는다."
              },
              "space_before_pt": {
                "type": "number",
                "minimum": 0,
                "maximum": 720,
                "description": "행 앞 원본 여백의 포인트 수. 본문 높이는 데이터에 따라 늘어난다."
              },
              "header_right_text": {
                "type": "string",
                "maxLength": 120,
                "description": "Right masthead descriptor starting at this source section/page break and retained on overflow pages. Requires page_break_before true."
              },
              "rule_before": {
                "type": "object",
                "properties": {
                  "color": {
                    "type": "string",
                    "pattern": "^#[0-9A-Fa-f]{6}$"
                  },
                  "space_after_pt": {
                    "type": "number",
                    "minimum": 0,
                    "maximum": 36,
                    "description": "Optional separation after the rule, in points. Omission retains the existing document spacing."
                  },
                  "width_pt": {
                    "type": "number",
                    "minimum": 0,
                    "maximum": 4
                  }
                },
                "required": [
                  "color",
                  "width_pt"
                ],
                "additionalProperties": false,
                "description": "An explicit freestanding original separator before this content row. Excludes table/chart grid lines."
              },
              "connector": {
                "type": "object",
                "description": "원본 도식의 구획 사이를 연결한다. horizontal은 같은 행의 인접 구획을 잇고 from_above는 직전 행에서 이 행 중앙으로 내려온다.",
                "properties": {
                  "direction": {
                    "type": "string",
                    "enum": [
                      "horizontal",
                      "from_above"
                    ]
                  },
                  "color": {
                    "type": "string",
                    "pattern": "^#[0-9A-Fa-f]{6}$"
                  },
                  "width_pt": {
                    "type": "number",
                    "minimum": 0.1,
                    "maximum": 4
                  }
                },
                "required": [
                  "direction",
                  "color",
                  "width_pt"
                ],
                "additionalProperties": false
              },
              "header_left_text": {
                "type": "string",
                "maxLength": 2000,
                "description": "첫 행 또는 강제 section page break의 왼쪽 머리글. 가변 연속 페이지에도 유지하며 빈 문자열은 비운다. 생략 시 기존 머리글을 유지한다."
              }
            },
            "required": [
              "regions"
            ],
            "additionalProperties": false,
            "allOf": [
              {
                "if": {
                  "required": [
                    "header_right_text"
                  ]
                },
                "then": {
                  "required": [
                    "page_break_before"
                  ],
                  "properties": {
                    "page_break_before": {
                      "const": true
                    }
                  }
                }
              }
            ]
          },
          "minItems": 0,
          "maxItems": 500
        },
        "label_styles": {
          "type": "object",
          "additionalProperties": {
            "$ref": "#/components/schemas/Style"
          },
          "propertyNames": {
            "$ref": "#/components/schemas/Key"
          },
          "maxProperties": 500
        },
        "block_styles": {
          "type": "object",
          "additionalProperties": {
            "$ref": "#/components/schemas/Style"
          },
          "propertyNames": {
            "$ref": "#/components/schemas/Key"
          },
          "maxProperties": 500
        },
        "tables": {
          "type": "object",
          "additionalProperties": {
            "type": "object",
            "properties": {
              "header_alignments": {
                "type": "object",
                "description": "일반 표 머리글의 표시 열 ID별 수평 정렬. 명시되지 않은 열은 표 머리글 기본 정렬을 따른다.",
                "propertyNames": {
                  "$ref": "#/components/schemas/Key"
                },
                "additionalProperties": {
                  "type": "string",
                  "enum": [
                    "left",
                    "center",
                    "right"
                  ]
                },
                "maxProperties": 128
              },
              "header_style": {
                "type": "object",
                "description": "원본 표의 머리글에만 적용하는 최소 높이와 정렬. 내용이 길면 행이 늘어난다.",
                "properties": {
                  "min_row_height_pt": {
                    "type": "number",
                    "minimum": 0,
                    "maximum": 200
                  },
                  "text_align": {
                    "type": "string",
                    "enum": [
                      "left",
                      "center",
                      "right"
                    ]
                  },
                  "vertical_align": {
                    "type": "string",
                    "enum": [
                      "top",
                      "middle",
                      "bottom"
                    ]
                  }
                },
                "additionalProperties": false
              },
              "header_background": {
                "type": "string",
                "pattern": "^#[0-9A-Fa-f]{6}$"
              },
              "header_foreground": {
                "type": "string",
                "pattern": "^#[0-9A-Fa-f]{6}$"
              },
              "border_color": {
                "type": "string",
                "pattern": "^#[0-9A-Fa-f]{6}$"
              },
              "alternate_start": {
                "type": "string",
                "enum": [
                  "odd",
                  "even"
                ]
              },
              "alternate_background": {
                "type": "string",
                "pattern": "^#[0-9A-Fa-f]{6}$"
              },
              "border_width_pt": {
                "type": "number",
                "minimum": 0,
                "maximum": 3
              },
              "space_after_pt": {
                "type": "number",
                "minimum": 0,
                "maximum": 36,
                "description": "표 다음에 더할 간격(pt). 0은 추가 간격 없음이며 미지정 시 기존 표 여백 유지."
              },
              "row_rule": {
                "type": "string",
                "enum": [
                  "grid",
                  "horizontal",
                  "body_horizontal",
                  "bottom",
                  "none"
                ]
              },
              "match_fact_cell_style": {
                "type": "object",
                "description": "지정된 계산 텍스트 사실과 값이 같은 잠긴 표 셀에만 기본 스타일을 적용한다. 미관측은 매칭하지 않는다.",
                "required": [
                  "fact_field_id",
                  "column_ids",
                  "style"
                ],
                "properties": {
                  "fact_field_id": {
                    "$ref": "#/components/schemas/Key"
                  },
                  "column_ids": {
                    "type": "array",
                    "minItems": 1,
                    "maxItems": 32,
                    "uniqueItems": true,
                    "items": {
                      "$ref": "#/components/schemas/Key"
                    }
                  },
                  "style": {
                    "$ref": "#/components/schemas/Style"
                  }
                },
                "additionalProperties": false
              },
              "row_group_rule": {
                "type": "object",
                "description": "선언된 연월 사실의 연도 변화에만 구분선을 표시한다. 첫 행과 미관측 값에는 선을 만들지 않는다.",
                "required": [
                  "field_id",
                  "key_format",
                  "group_by",
                  "color",
                  "width_pt"
                ],
                "properties": {
                  "field_id": {
                    "$ref": "#/components/schemas/Key"
                  },
                  "key_format": {
                    "type": "string",
                    "enum": [
                      "year_month"
                    ]
                  },
                  "group_by": {
                    "type": "string",
                    "enum": [
                      "year"
                    ]
                  },
                  "color": {
                    "type": "string",
                    "pattern": "^#[0-9A-Fa-f]{6}$"
                  },
                  "width_pt": {
                    "type": "number",
                    "minimum": 0,
                    "maximum": 3
                  }
                },
                "additionalProperties": false
              },
              "column_widths_pct": {
                "type": "object",
                "additionalProperties": {
                  "type": "number",
                  "minimum": 1,
                  "maximum": 100
                },
                "propertyNames": {
                  "$ref": "#/components/schemas/Key"
                },
                "maxProperties": 500
              },
              "column_groups": {
                "type": "array",
                "maxItems": 32,
                "items": {
                  "type": "object",
                  "required": [
                    "id",
                    "title",
                    "column_ids"
                  ],
                  "properties": {
                    "id": {
                      "$ref": "#/components/schemas/Key"
                    },
                    "title": {
                      "type": "string",
                      "minLength": 1,
                      "maxLength": 120
                    },
                    "column_ids": {
                      "type": "array",
                      "minItems": 1,
                      "maxItems": 128,
                      "uniqueItems": true,
                      "items": {
                        "$ref": "#/components/schemas/Key"
                      }
                    },
                    "width_pct": {
                      "type": "number",
                      "minimum": 1,
                      "maximum": 100
                    }
                  },
                  "additionalProperties": false
                },
                "description": "하나의 표시 열에 배치할 의미 열 ID. 각 셀의 원래 편집 대상과 근거는 유지한다. 서버가 현재 수신자의 열로 투영하고 비어 있는 그룹을 제외한다."
              },
              "hidden_column_ids": {
                "type": "array",
                "items": {
                  "$ref": "#/components/schemas/Key"
                },
                "uniqueItems": true,
                "maxItems": 200,
                "description": "원본 인쇄 칸이 없는 내부 메타데이터 열. 바인딩과 권한 검사용 데이터에 유지한다."
              },
              "continuation_of": {
                "$ref": "#/components/schemas/Key"
              },
              "suppress_title": {
                "type": "boolean"
              },
              "suppress_header": {
                "type": "boolean"
              },
              "title_style": {
                "$ref": "#/components/schemas/Style"
              },
              "level_backgrounds": {
                "type": "object",
                "description": "원본 등급표의 같은 행에 있는 서버 계산 등급에 따라 지정 열의 배경색을 선택한다. 미관측 등급에는 적용하지 않는다.",
                "properties": {
                  "column_id": {
                    "$ref": "#/components/schemas/Key"
                  },
                  "field_id": {
                    "$ref": "#/components/schemas/Key"
                  },
                  "colors": {
                    "type": "object",
                    "propertyNames": {
                      "pattern": "^[0-9]{1,3}$"
                    },
                    "additionalProperties": {
                      "type": "string",
                      "pattern": "^#[0-9A-Fa-f]{6}$"
                    },
                    "minProperties": 1,
                    "maxProperties": 16
                  }
                },
                "required": [
                  "column_id",
                  "field_id",
                  "colors"
                ],
                "additionalProperties": false
              },
              "cell_styles": {
                "type": "object",
                "description": "원본 표의 행 ID와 의미 열 ID별 기본 서식. 사용자 편집 서식이 이 기본값보다 우선한다.",
                "propertyNames": {
                  "$ref": "#/components/schemas/Key"
                },
                "maxProperties": 1000,
                "additionalProperties": {
                  "type": "object",
                  "propertyNames": {
                    "$ref": "#/components/schemas/Key"
                  },
                  "maxProperties": 500,
                  "additionalProperties": {
                    "$ref": "#/components/schemas/Style"
                  }
                }
              },
              "transpose_row_label_style": {
                "$ref": "#/components/schemas/Style"
              },
              "transpose_header_column": {
                "$ref": "#/components/schemas/Key"
              },
              "top_rule": {
                "type": "boolean",
                "description": "Optional top horizontal rule above the first displayed table row, using border_color/border_width_pt. Default false preserves existing output. Repeated headers retain the rule after page breaks. Does not create vertical borders."
              },
              "transpose_inherit_column_background": {
                "type": "boolean",
                "default": false,
                "description": "Opt in to inheriting a uniform explicit data-column background on its transpose row label. Mixed/missing backgrounds do not propagate; explicit label and user styles retain priority. Omission preserves legacy output."
              }
            },
            "additionalProperties": false
          },
          "propertyNames": {
            "$ref": "#/components/schemas/Key"
          },
          "maxProperties": 500
        },
        "charts": {
          "type": "object",
          "additionalProperties": {
            "type": "object",
            "properties": {
              "height_pt": {
                "type": "number",
                "minimum": 20,
                "maximum": 600
              },
              "palette": {
                "type": "array",
                "items": {
                  "type": "string",
                  "pattern": "^#[0-9A-Fa-f]{6}$"
                },
                "minItems": 1,
                "maxItems": 8,
                "description": "y_fields 순서에 대응하는 원본 계열 색상"
              },
              "render_mode": {
                "type": "string",
                "enum": [
                  "line",
                  "bar",
                  "composition_bar",
                  "horizontal_interval",
                  "horizontal_bar",
                  "magnitude_track"
                ]
              },
              "point_colors": {
                "type": "object",
                "propertyNames": {
                  "$ref": "#/components/schemas/Key"
                },
                "additionalProperties": {
                  "type": "string",
                  "pattern": "^#[0-9A-Fa-f]{6}$"
                },
                "maxProperties": 1000
              },
              "y_scale": {
                "type": "object",
                "properties": {
                  "min": {
                    "type": "number"
                  },
                  "max": {
                    "type": "number"
                  }
                },
                "required": [
                  "min",
                  "max"
                ],
                "additionalProperties": false
              },
              "point_radius_pt": {
                "type": "number",
                "minimum": 0,
                "maximum": 8
              },
              "title_style": {
                "$ref": "#/components/schemas/Style"
              },
              "y_label_position": {
                "type": "string",
                "enum": [
                  "top-left",
                  "below",
                  "left-vertical"
                ]
              },
              "show_legend": {
                "type": "boolean"
              },
              "inner_title": {
                "type": "string",
                "maxLength": 200,
                "description": "Mandatory fixed source copy inside the chart frame, distinct from the document section heading."
              },
              "inner_title_style": {
                "$ref": "#/components/schemas/Style"
              },
              "subtitle": {
                "type": "string",
                "maxLength": 500,
                "description": "Mandatory fixed source copy inside the chart frame, distinct from the document section heading."
              },
              "subtitle_style": {
                "$ref": "#/components/schemas/Style"
              },
              "line_styles": {
                "type": "array",
                "items": {
                  "type": "string",
                  "enum": [
                    "solid",
                    "dashed",
                    "dotted"
                  ]
                },
                "minItems": 1,
                "maxItems": 8,
                "description": "Declared line style in y_fields order. When supplied, length must equal the chart series count."
              },
              "y_bands": {
                "type": "array",
                "maxItems": 16,
                "items": {
                  "type": "object",
                  "properties": {
                    "min": {
                      "type": "number"
                    },
                    "max": {
                      "type": "number"
                    },
                    "color": {
                      "type": "string",
                      "pattern": "^#[0-9A-Fa-f]{6}$"
                    }
                  },
                  "required": [
                    "min",
                    "max",
                    "color"
                  ],
                  "additionalProperties": false
                },
                "description": "Source plot-background bands in ascending non-overlapping order. Require explicit y_scale, min < max, and each band within that scale. Never alter plotted observations."
              },
              "track_color": {
                "type": "string",
                "pattern": "^#[0-9A-Fa-f]{6}$"
              },
              "zero_line": {
                "type": "object",
                "description": "수평 막대의 실제 숫자 0 위치에 표시하는 기준선. 축 범위를 바꾸지 않는다.",
                "required": [
                  "color",
                  "width_pt"
                ],
                "properties": {
                  "color": {
                    "type": "string",
                    "pattern": "^#[0-9A-Fa-f]{6}$"
                  },
                  "width_pt": {
                    "type": "number",
                    "minimum": 0,
                    "maximum": 3
                  }
                },
                "additionalProperties": false
              },
              "value_show_positive_sign": {
                "type": "boolean",
                "description": "수평 막대의 양수 계산 라벨에만 +를 표시한다. 명시된 문장 라벨과0·결측값은 바꾸지 않는다."
              },
              "track_radius_pt": {
                "type": "number",
                "minimum": 0,
                "maximum": 16
              },
              "size_label": {
                "type": "string",
                "minLength": 1,
                "maxLength": 40
              },
              "value_suffix": {
                "type": "string",
                "maxLength": 20
              },
              "domain_step": {
                "type": "number",
                "exclusiveMinimum": 0,
                "maximum": 1000000000
              },
              "label_style": {
                "$ref": "#/components/schemas/Style"
              },
              "value_style": {
                "$ref": "#/components/schemas/Style"
              },
              "category_colors": {
                "type": "object",
                "additionalProperties": {
                  "type": "string",
                  "pattern": "^#[0-9A-Fa-f]{6}$"
                },
                "propertyNames": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 200
                },
                "maxProperties": 500
              },
              "legend_columns": {
                "type": "integer",
                "minimum": 1,
                "maximum": 4
              },
              "legend_inset_pt": {
                "type": "number",
                "minimum": 0,
                "maximum": 32,
                "description": "Composition-bar-only legend inset from both horizontal edges in points. Omission uses 0. The remaining legend width must be at least 32 points. This does not change bar values, font sizes, or page margins."
              },
              "scatter_lines": {
                "type": "array",
                "minItems": 1,
                "maxItems": 2,
                "description": "단일 수치 계열 산점도의 실제 유효 관측값으로 계산한 선형 적합선 또는 동일값 기준선. 현재 표시 축에 잘라 그리며 관측값이나 축 범위를 바꾸지 않는다. 생략 시 기존 출력 유지.",
                "items": {
                  "type": "object",
                  "properties": {
                    "kind": {
                      "type": "string",
                      "enum": [
                        "linear_fit",
                        "identity"
                      ]
                    },
                    "label": {
                      "type": "string",
                      "minLength": 1,
                      "maxLength": 120
                    },
                    "style": {
                      "type": "object",
                      "properties": {
                        "foreground": {
                          "type": "string",
                          "pattern": "^#[0-9A-Fa-f]{6}$"
                        },
                        "border_style": {
                          "type": "string",
                          "enum": [
                            "solid",
                            "dashed",
                            "dotted"
                          ]
                        },
                        "border_width_pt": {
                          "type": "number",
                          "minimum": 0,
                          "maximum": 3
                        }
                      },
                      "additionalProperties": false
                    }
                  },
                  "required": [
                    "kind"
                  ],
                  "additionalProperties": false
                }
              },
              "quadrant_labels": {
                "type": "array",
                "description": "단일 수치 계열 산점도에서 관측 x·y 중앙값으로 나눈 네 영역의 이름. 왼쪽 위, 오른쪽 위, 왼쪽 아래, 오른쪽 아래 순서이며 점 번호는 series_field에서 가져온다.",
                "minItems": 4,
                "maxItems": 4,
                "items": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 20
                }
              },
              "y_reference_lines": {
                "type": "array",
                "maxItems": 16,
                "description": "원본에 지정된 수치 y축 기준선. 관측값을 바꾸지 않으며 자동 축 범위에 기준값을 포함한다.",
                "items": {
                  "type": "object",
                  "properties": {
                    "value": {
                      "type": "number"
                    },
                    "label": {
                      "type": "string",
                      "minLength": 1,
                      "maxLength": 120
                    },
                    "style": {
                      "$ref": "#/components/schemas/Style"
                    }
                  },
                  "required": [
                    "value"
                  ],
                  "additionalProperties": false
                }
              },
              "line_legend_style": {
                "$ref": "#/components/schemas/Style"
              },
              "legend_position": {
                "type": "string",
                "enum": [
                  "bottom",
                  "top_right"
                ],
                "description": "Line-chart legend placement, bottom or measured top-right with line-style swatches; omission preserveslegacy."
              },
              "highlight_max_policy": {
                "type": "string",
                "enum": [
                  "first_positive"
                ],
                "description": "최대값이 양수인 경우에만 첫 번째 최대 항목을 강조한다. 생략 시 기존 동률 강조 규칙을 유지한다."
              },
              "highlight_max_color": {
                "type": "string",
                "pattern": "^#[0-9A-Fa-f]{6}$"
              },
              "interval_positive_color": {
                "type": "string",
                "pattern": "^#[0-9A-Fa-f]{6}$"
              },
              "interval_negative_color": {
                "type": "string",
                "pattern": "^#[0-9A-Fa-f]{6}$"
              },
              "reference_above_color": {
                "type": "string",
                "pattern": "^#[0-9A-Fa-f]{6}$"
              },
              "value_label_series": {
                "type": "array",
                "minItems": 1,
                "uniqueItems": true,
                "items": {
                  "type": "integer",
                  "minimum": 0
                }
              },
              "value_fixed_decimals": {
                "type": "integer",
                "minimum": 0,
                "maximum": 8
              },
              "show_reference_value": {
                "type": "boolean"
              },
              "bubble_radius_policy": {
                "type": "string",
                "enum": [
                  "sqrt_starts"
                ]
              },
              "axis_contract": {
                "type": "object",
                "properties": {
                  "x": {
                    "type": "object",
                    "properties": {
                      "bounds": {
                        "type": "array",
                        "minItems": 2,
                        "maxItems": 2,
                        "items": {
                          "anyOf": [
                            {
                              "type": "number"
                            },
                            {
                              "type": "null"
                            }
                          ]
                        }
                      },
                      "integral": {
                        "type": "boolean"
                      },
                      "flat_step": {
                        "type": "number",
                        "exclusiveMinimum": 0
                      },
                      "padding_ratio": {
                        "type": "number",
                        "minimum": 0,
                        "maximum": 1,
                        "description": "관측·기준값 범위의 비율로 여유를 둔 뒤 유효 눈금으로 반올림한다. 생략 시 기존 한 눈금 여유 규칙을 유지한다."
                      },
                      "target_intervals": {
                        "type": "integer",
                        "minimum": 2,
                        "maximum": 12,
                        "description": "Preferred data-axis interval density before nice step rounding; no forced extrema. Omitted retains legacy4 (bar5)."
                      },
                      "range_kind": {
                        "type": "string",
                        "enum": [
                          "data",
                          "percentage"
                        ],
                        "description": "Explicit axis meaning. data (default) uses the current nice-step/headroom rule. percentage represents each declared percent value against the complete 0..100 whole; it is permitted only for readonly percent facts and rejects values or references outside that physical range. This does not infer units from labels."
                      }
                    },
                    "additionalProperties": false
                  },
                  "y": {
                    "type": "object",
                    "properties": {
                      "bounds": {
                        "type": "array",
                        "minItems": 2,
                        "maxItems": 2,
                        "items": {
                          "anyOf": [
                            {
                              "type": "number"
                            },
                            {
                              "type": "null"
                            }
                          ]
                        }
                      },
                      "integral": {
                        "type": "boolean"
                      },
                      "flat_step": {
                        "type": "number",
                        "exclusiveMinimum": 0
                      },
                      "padding_ratio": {
                        "type": "number",
                        "minimum": 0,
                        "maximum": 1,
                        "description": "관측·기준값 범위의 비율로 여유를 둔 뒤 유효 눈금으로 반올림한다. 생략 시 기존 한 눈금 여유 규칙을 유지한다."
                      },
                      "target_intervals": {
                        "type": "integer",
                        "minimum": 2,
                        "maximum": 12,
                        "description": "Preferred data-axis interval density before nice step rounding; no forced extrema. Omitted retains legacy4 (bar5)."
                      },
                      "range_kind": {
                        "type": "string",
                        "enum": [
                          "data",
                          "percentage"
                        ],
                        "description": "Explicit axis meaning. data (default) uses the current nice-step/headroom rule. percentage represents each declared percent value against the complete 0..100 whole; it is permitted only for readonly percent facts and rejects values or references outside that physical range. This does not infer units from labels."
                      }
                    },
                    "additionalProperties": false
                  }
                },
                "minProperties": 1,
                "additionalProperties": false
              },
              "missing_value_marker": {
                "type": "string",
                "enum": [
                  "cross"
                ]
              },
              "point_bands": {
                "type": "array",
                "maxItems": 16,
                "items": {
                  "type": "object",
                  "properties": {
                    "min": {
                      "type": "number"
                    },
                    "max": {
                      "type": "number"
                    },
                    "color": {
                      "type": "string",
                      "pattern": "^#[0-9A-Fa-f]{6}$"
                    }
                  },
                  "required": [
                    "min",
                    "max",
                    "color"
                  ],
                  "additionalProperties": false
                },
                "description": "선형 차트의 점 등급. 하한 포함, 상한 미포함. 마지막 구간의 상한은 포함."
              },
              "show_value_labels": {
                "type": "boolean"
              },
              "category_labels": {
                "type": "object",
                "additionalProperties": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 120
                },
                "propertyNames": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 200
                },
                "maxProperties": 500
              },
              "suppress_title": {
                "type": "boolean",
                "description": "차트의 제목을 접근성 이름으로 보존하고 별도 제목 행만 생략한다."
              },
              "legend_detail": {
                "description": "Composition-bar legend detail: two_line shows count/percent below each category; overflow moves narrow-segment values to the legend; category_only shows category names only and displays raw value labels solely inside segments that fit without shrinking fonts. Unfitting values are not added outside the bar. Default omission preserves existing rendering.",
                "type": "string",
                "enum": [
                  "two_line",
                  "overflow",
                  "category_only",
                  "aligned_columns"
                ]
              },
              "legend_value_order": {
                "enum": [
                  "percent_first"
                ],
                "type": "string"
              },
              "subtitle_fact_id": {
                "$ref": "#/components/schemas/Key"
              },
              "plot_width_pct": {
                "type": "number",
                "exclusiveMinimum": 0,
                "maximum": 100,
                "description": "Chart drawing width as a percentage of available inner width. Center the drawing without scaling fonts or changing requested height. Shared SVG and PDF use the same drawing. Headings retain the container width."
              },
              "y_tick_style": {
                "type": "object",
                "properties": {
                  "font_size_pt": {
                    "type": "number",
                    "exclusiveMinimum": 0,
                    "maximum": 48
                  },
                  "foreground": {
                    "type": "string",
                    "pattern": "^#[0-9A-Fa-f]{6}$"
                  },
                  "bold": {
                    "type": "boolean"
                  }
                },
                "additionalProperties": false,
                "description": "Original-template numeric Y-axis tick style for Cartesian charts. Supports source fractional sizes such as 7.7pt. Separate from editable body Style, whose 8pt minimum remains unchanged. Other labels and data values keep their independent styles."
              },
              "x_tick_style": {
                "type": "object",
                "properties": {
                  "font_size_pt": {
                    "type": "number",
                    "exclusiveMinimum": 0,
                    "maximum": 48
                  },
                  "foreground": {
                    "type": "string",
                    "pattern": "^#[0-9A-Fa-f]{6}$"
                  },
                  "bold": {
                    "type": "boolean"
                  }
                },
                "additionalProperties": false,
                "description": "Explicit X-axis tick style for supported Cartesian numeric or calendar-date ticks, separate from body text. Omission preserves existing rendering."
              },
              "axis_title_style": {
                "type": "object",
                "properties": {
                  "font_size_pt": {
                    "type": "number",
                    "exclusiveMinimum": 0,
                    "maximum": 48
                  },
                  "foreground": {
                    "type": "string",
                    "pattern": "^#[0-9A-Fa-f]{6}$"
                  },
                  "bold": {
                    "type": "boolean"
                  }
                },
                "additionalProperties": false,
                "description": "Explicit chart text style for axis titles. Default omission preserves previous rendering. The chart engine must measure the selected font for layout."
              },
              "cell_height_pt": {
                "type": "number",
                "minimum": 1,
                "maximum": 600,
                "description": "Optional heatmap row height in physical points. Together with explicit plot margins, preserve the template's measured cell geometry without shrinking fonts. Omission preserves existing SVG geometry. Does not change values, color domains or row order."
              },
              "plot_margins_pt": {
                "type": "object",
                "properties": {
                  "left": {
                    "type": "number",
                    "minimum": 0,
                    "maximum": 600
                  },
                  "right": {
                    "type": "number",
                    "minimum": 0,
                    "maximum": 600
                  },
                  "top": {
                    "type": "number",
                    "minimum": 0,
                    "maximum": 600
                  },
                  "bottom": {
                    "type": "number",
                    "minimum": 0,
                    "maximum": 600
                  }
                },
                "required": [
                  "left",
                  "right",
                  "top",
                  "bottom"
                ],
                "additionalProperties": false,
                "description": "Opt-in nominal minimum chart plot margins in physical points from the drawing bounds. Grow margins when measured ticks, value labels or vertical titles require space; retain a positive plot viewport and wrap category labels or grow chart height without shrinking declared fonts or clipping data. Horizontal interval rows use slot midpoints. Domain calculation is unchanged."
              },
              "y_label_offset_pt": {
                "type": "number",
                "minimum": 0,
                "maximum": 100,
                "description": "X distance from chart drawing left edge for left-vertical Y-axis title, in points; default 12."
              },
              "show_size_note": {
                "type": "boolean",
                "description": "Show the bubble-size explanatory note. Omitted means true. Does not change size encoding, selected labels, or size_label semantics."
              },
              "x_value_suffix": {
                "type": "string",
                "maxLength": 20,
                "description": "Explicit display suffix. For bar charts append to categorical X tick labels before measuring their layout; raw X values and ordering remain unchanged. Existing sized-bubble coordinate labels retain their suffix behavior. The template is responsible for declaring the suffix and raw value representation."
              },
              "interval_line_width_pt": {
                "type": "number",
                "exclusiveMinimum": 0,
                "maximum": 8,
                "description": "Optional horizontal interval geometry in points. Omission preserves existing rendering."
              },
              "interval_cap_width_pt": {
                "type": "number",
                "exclusiveMinimum": 0,
                "maximum": 8,
                "description": "Optional horizontal interval geometry in points. Omission preserves existing rendering."
              },
              "interval_cap_half_height_pt": {
                "type": "number",
                "maximum": 12,
                "description": "Horizontal interval cap half-height in points; zero explicitly hides caps. Omission preserves legacy.",
                "minimum": 0
              },
              "zero_reference_style": {
                "type": "object",
                "properties": {
                  "foreground": {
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
                      "dotted"
                    ]
                  }
                },
                "additionalProperties": false,
                "description": "Optional horizontal-interval zero reference line style. Omission preserves previous rendering."
              },
              "x_date_presentation": {
                "type": "string",
                "enum": [
                  "month_day_slash",
                  "year_month_short",
                  "day_of_month",
                  "day_of_month_padded"
                ],
                "description": "Explicit line/bar-chart calendar label presentation: ISOdate→MM/DD or actualYYYY-MM/ISOdate→YY-MM. Rawvalues/order unchanged; omission preserveslegacy."
              },
              "x_tick_calendar_days": {
                "type": "integer",
                "minimum": 1,
                "maximum": 31,
                "description": "Optional calendar-day tick interval for line charts with explicit x_date_presentation. Label first/last points and dates whose day-of-month is a multiple of this interval. All observations remain plotted; the number of ticks varies with actual date range."
              },
              "show_x_label": {
                "type": "boolean",
                "default": true,
                "description": "Optional visible numeric-axis title on line/bar/interval/stacked-bar/waterfall and horizontal-bar modes. False removes only that title and reserved spacing; semantic labels and data remain available. Omission preserves legacy rendering."
              },
              "line_point_inset_pt": {
                "type": "number",
                "minimum": 0,
                "maximum": 100,
                "description": "Optional line-only point layout: first/last point centers are this many pt inside plot edges; interior observations are evenly spaced in input order. A single observation is centered. Corresponding date tick centers use the same positions. Omitted preserves existing category-slot midpoint positioning. Inset must fit the actual plot width."
              },
              "bar_height_pt": {
                "type": "number",
                "minimum": 1,
                "maximum": 96,
                "description": "Optional explicit horizontal_bar/magnitude_track bar thickness in pt, fitting inside each row. Omitted preserves legacy proportional thickness. Data and axis domains are unaffected."
              },
              "row_min_height_pt": {
                "type": "number",
                "minimum": 1,
                "maximum": 256,
                "description": "Optional minimum row pitch for horizontal_bar/magnitude_track. Long labels/values may increase row height; repeated data rows increase total chart height. Omitted preserves existing natural row sizing."
              },
              "bar_width_ratio": {
                "type": "number",
                "minimum": 0.01,
                "maximum": 1,
                "description": "Optional bar-chart painted width as a fraction of each series slot within a category. Explicit bars are centered on their slot, with no legacy fixed width cap. Omitted preserves existing cap and spacing. Data, category order and axis remain unchanged."
              },
              "caption_inset_pt": {
                "type": "number",
                "minimum": 0,
                "maximum": 48,
                "description": "Optional chart caption horizontal inset in pt; omitted retains7.5pt. Applied consistently to wrapping width and alignment."
              },
              "caption_top_pt": {
                "type": "number",
                "minimum": 0,
                "maximum": 48,
                "description": "Optional inset above inner title/subtitle caption text; omitted retains6pt. Does not change raw plot size."
              },
              "caption_bottom_pt": {
                "type": "number",
                "minimum": 0,
                "maximum": 48,
                "description": "Optional space between the final caption line box and raw plot; omitted retains4pt. Source caption baseline-to-plot gap also includes line leading minus font size."
              },
              "count_fixed_decimals": {
                "type": "integer",
                "minimum": 0,
                "maximum": 8
              },
              "heatmap_scale": {
                "type": "object",
                "properties": {
                  "min": {
                    "type": "number"
                  },
                  "max": {
                    "type": "number"
                  },
                  "rgb_palette": {
                    "type": "array",
                    "minItems": 2,
                    "maxItems": 3,
                    "items": {
                      "type": "array",
                      "minItems": 3,
                      "maxItems": 3,
                      "items": {
                        "type": "number",
                        "minimum": 0,
                        "maximum": 1
                      }
                    }
                  },
                  "ink_threshold": {
                    "type": "number"
                  },
                  "ink_absolute": {
                    "type": "boolean"
                  },
                  "weak_ink_color": {
                    "type": "string",
                    "pattern": "^#[0-9A-Fa-f]{6}$"
                  },
                  "strong_ink_color": {
                    "type": "string",
                    "pattern": "^#[0-9A-Fa-f]{6}$"
                  },
                  "missing_color": {
                    "type": "string",
                    "pattern": "^#[0-9A-Fa-f]{6}$"
                  }
                },
                "required": [
                  "min",
                  "max"
                ],
                "additionalProperties": false
              },
              "segment_label_mode": {
                "type": "string",
                "enum": [
                  "count",
                  "category_count_share"
                ]
              },
              "value_label_position": {
                "type": "string",
                "enum": [
                  "column",
                  "bar_end"
                ],
                "description": "수평 막대 값 라벨 위치. column은 기존 고정 값 열, bar_end는 각 막대 끝이며 미지정은 column이다."
              },
              "x_reference_lines": {
                "type": "array",
                "maxItems": 16,
                "description": "Explicit numeric X-axis references in horizontal interval charts, included in the data-driven domain; omission preserves legacy.",
                "items": {
                  "type": "object",
                  "properties": {
                    "value": {
                      "type": "number"
                    },
                    "label": {
                      "type": "string",
                      "minLength": 1,
                      "maxLength": 120
                    },
                    "style": {
                      "$ref": "#/components/schemas/Style"
                    }
                  },
                  "required": [
                    "value"
                  ],
                  "additionalProperties": false
                }
              },
              "x_tick_position": {
                "type": "string",
                "enum": [
                  "top",
                  "bottom"
                ],
                "description": "Horizontal interval numeric tick placement. Omission retains bottom."
              },
              "point_label_heading": {
                "type": "string",
                "minLength": 1,
                "maxLength": 120,
                "description": "Explicit heading for right-hand per-point annotation column; uses axis_title_style and reserves measured space."
              },
              "x_tick_calendar_months": {
                "type": "integer",
                "minimum": 1,
                "maximum": 12,
                "description": "Actual calendar month cadence for year_month_short line labels, anchoredJanuary; includefirst/last, one label per monthbucket, retainallpoints."
              },
              "partial_observation_style": {
                "$ref": "#/components/schemas/Style",
                "description": "Explicitline-chart partial-observation slotfill/background and incomingsegment borderstyle. Data/state unchanged."
              },
              "x_tick_stride": {
                "type": "integer",
                "minimum": 1,
                "maximum": 500,
                "description": "순서가 있는 선·막대 차트의 범주 눈금을 이 간격으로 표시한다. 첫·마지막·부분 관측 구간은 유지하며 미지정 시 기존 자동 간격을 사용한다. 원자료·행 순서·축 범위는 바꾸지 않는다."
              },
              "missing_series_band": {
                "type": "object",
                "description": "Opt-in line-chart X-slot shading where the declared Y series is null or absent. Consecutive missing slots merge to midpoint boundaries; numeric zero is observed. All source points, ordering and axes remain unchanged. The band is behind chart marks and labels.",
                "properties": {
                  "series_field": {
                    "$ref": "#/components/schemas/Key"
                  },
                  "fill_color": {
                    "type": "string",
                    "pattern": "^#[0-9A-Fa-f]{6}$"
                  },
                  "label": {
                    "type": "string",
                    "minLength": 1,
                    "maxLength": 120
                  },
                  "label_style": {
                    "type": "object",
                    "properties": {
                      "font_size_pt": {
                        "type": "number",
                        "exclusiveMinimum": 0,
                        "maximum": 48
                      },
                      "foreground": {
                        "type": "string",
                        "pattern": "^#[0-9A-Fa-f]{6}$"
                      },
                      "bold": {
                        "type": "boolean"
                      }
                    },
                    "additionalProperties": false,
                    "description": "Optional explicit text style for the missing-series band label; independent of body text style."
                  },
                  "series_index": {
                    "type": "integer",
                    "minimum": 0,
                    "maximum": 7,
                    "description": "Zero-based Y-series index. Profile validation must verify that the document specification y_fields at this index equals series_field; no label/name inference is allowed."
                  }
                },
                "required": [
                  "series_field",
                  "series_index",
                  "fill_color"
                ],
                "additionalProperties": false
              },
              "secondary_value_style": {
                "$ref": "#/components/schemas/Style",
                "description": "Optional explicit text style for a declared secondary horizontal-bar value column. Its own font metrics determine width and row height; omitted inherits primary value_style. Values, ordering and permissions are unchanged."
              },
              "show_x_tick_labels": {
                "type": "boolean",
                "description": "Optional line/bar/stacked-bar X tick-text visibility. False hides only tick text; points, ordering, axes and explicit priority metadata remain unchanged. Default true."
              },
              "legend_style": {
                "$ref": "#/components/schemas/Style",
                "description": "Optional categorical bar/stacked-bar legend text style; omission retains legacy font and placement."
              },
              "legend_swatch": {
                "type": "object",
                "properties": {
                  "width_pt": {
                    "type": "number",
                    "minimum": 1,
                    "maximum": 24
                  },
                  "height_pt": {
                    "type": "number",
                    "minimum": 1,
                    "maximum": 24
                  },
                  "gap_pt": {
                    "type": "number",
                    "minimum": 0,
                    "maximum": 16
                  },
                  "entry_gap_pt": {
                    "type": "number",
                    "minimum": 0,
                    "maximum": 32
                  }
                },
                "required": [
                  "width_pt",
                  "height_pt"
                ],
                "additionalProperties": false
              },
              "x_tick_priority_rule_style": {
                "$ref": "#/components/schemas/Style",
                "description": "Optional reference stroke at the leading midpoint boundary of explicit priority slots, excluding the first point. Uses border_color/foreground, border_width_pt and border_style; never infers a date from text."
              },
              "peak_marker": {
                "type": "object",
                "properties": {
                  "radius_pt": {
                    "type": "number",
                    "minimum": 0,
                    "maximum": 8
                  },
                  "color": {
                    "type": "string",
                    "pattern": "^#[0-9A-Fa-f]{6}$"
                  }
                },
                "required": [
                  "radius_pt",
                  "color"
                ],
                "additionalProperties": false,
                "description": "Optional line marker for the first maximum of each observed series. Handles zero/negative maxima and leaves raw data and line stroke unchanged."
              },
              "partial_value_opacity": {
                "type": "number",
                "exclusiveMinimum": 0,
                "maximum": 1,
                "description": "Optional opacity of partial-observation line segments, points or bars. Requires explicit observation_state_field. Axis, legend, references and value labels remain opaque; omitted preserves existing drawing."
              },
              "point_markers": {
                "type": "object",
                "description": "Explicit stable point-ID marker styles for one declared line series. Changes selected circles only; line strokes, values, other series and ordering remain unchanged.",
                "additionalProperties": {
                  "type": "object",
                  "properties": {
                    "series_index": {
                      "type": "integer",
                      "minimum": 0,
                      "maximum": 7
                    },
                    "radius_pt": {
                      "type": "number",
                      "exclusiveMinimum": 0,
                      "maximum": 8
                    },
                    "color": {
                      "type": "string",
                      "pattern": "^#[0-9A-Fa-f]{6}$"
                    }
                  },
                  "required": [
                    "series_index",
                    "radius_pt",
                    "color"
                  ],
                  "additionalProperties": false
                },
                "propertyNames": {
                  "$ref": "#/components/schemas/Key"
                }
              },
              "point_marker_legend": {
                "type": "object",
                "description": "Optional explicit dot legend item for selected-point markers, in addition to the ordinary line-series legend. Its presence describes the marker meaning and does not imply that any point is selected.",
                "properties": {
                  "label": {
                    "type": "string",
                    "minLength": 1,
                    "maxLength": 120
                  },
                  "color": {
                    "type": "string",
                    "pattern": "^#[0-9A-Fa-f]{6}$"
                  },
                  "radius_pt": {
                    "type": "number",
                    "exclusiveMinimum": 0,
                    "maximum": 8
                  }
                },
                "required": [
                  "label",
                  "color",
                  "radius_pt"
                ],
                "additionalProperties": false
              },
              "value_thousands_separator": {
                "type": "boolean",
                "description": "Optional line-chart numeric value-label grouping. True adds thousands separators; omitted retains existing display. Explicit authored/text point labels and raw values remain unchanged."
              }
            },
            "additionalProperties": false
          },
          "propertyNames": {
            "$ref": "#/components/schemas/Key"
          },
          "maxProperties": 500
        },
        "title_block_id": {
          "$ref": "#/components/schemas/Key",
          "description": "원본에서 문서 제목에 해당하는 표시 블록. 이 블록의 값으로 기본 제목을 한 번만 표시한다."
        },
        "header_align": {
          "type": "string",
          "enum": [
            "left",
            "center",
            "right"
          ],
          "description": "Alignment of the source masthead. Omission preserves the existing left alignment."
        },
        "show_section_rule": {
          "type": "boolean",
          "default": true,
          "description": "Whether to show the engine section separator after the introductory area. Does not remove rules inside source tables or charts."
        },
        "footer_align": {
          "type": "string",
          "enum": [
            "left",
            "center",
            "right"
          ],
          "description": "Legacy serialized preference retained for compatibility. The current unified footer policy places source text on the left and actual page number on the right, below the separator."
        },
        "header_brand_style": {
          "$ref": "#/components/schemas/Style",
          "description": "Optional typography of the leading brand in a split header. The first run of three spaces separates the brand and the trailing description."
        },
        "header_style": {
          "$ref": "#/components/schemas/Style",
          "description": "Source header typography and separator style. Explicit text_align overrides header_align. border_style none suppresses only this area separator, without removing source table or chart rules."
        },
        "footer_style": {
          "$ref": "#/components/schemas/Style",
          "description": "Source footer typography and separator style. Explicit text_align overrides footer_align. border_style none suppresses only this area separator, without removing source table or chart rules."
        },
        "footer_block_ids": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Key"
          },
          "uniqueItems": true,
          "minItems": 1,
          "maxItems": 32,
          "description": "Visible fixed/field blocks composed inline in the repeating footer, in this order, and removed from body flow. Text/style/edit roles remain bound. Audience projection removes hidden references; never substitute unprojected facts."
        },
        "header_right_text": {
          "type": "string",
          "maxLength": 120,
          "description": "Mandatory source descriptor aligned to the right of the masthead, independently of its left branding."
        },
        "header_right_style": {
          "$ref": "#/components/schemas/Style"
        },
        "page_number_format": {
          "type": "string",
          "enum": [
            "page",
            "padded_page",
            "page_total",
            "padded_page_total"
          ],
          "default": "page",
          "description": "Current unified footer policy always prints at least two digits. Legacy page/page_total remain serialized aliases of padded_page/padded_page_total; total modes include actual total pages. This does not alter old approved PDF bytes."
        },
        "repeat_styles": {
          "type": "object",
          "propertyNames": {
            "$ref": "#/components/schemas/Key"
          },
          "additionalProperties": {
            "type": "object",
            "properties": {
              "background": {
                "type": "string",
                "pattern": "^#[0-9A-Fa-f]{6}$"
              },
              "padding_pt": {
                "type": "number",
                "minimum": 0,
                "maximum": 32
              },
              "min_height_pt": {
                "type": "number",
                "minimum": 0,
                "maximum": 700,
                "description": "첫 지면에서 확보하는 최소 높이. 긴 내용은 계속 흐르고 후속 페이지에 빈 공간을 강제하지 않는다."
              },
              "border_color": {
                "type": "string",
                "pattern": "^#[0-9A-Fa-f]{6}$"
              },
              "left_rule_color": {
                "type": "string",
                "pattern": "^#[0-9A-Fa-f]{6}$"
              },
              "border_width_pt": {
                "type": "number",
                "minimum": 0,
                "maximum": 4
              },
              "corner_radius_pt": {
                "type": "number",
                "minimum": 0,
                "maximum": 32
              },
              "left_rule_width_pt": {
                "type": "number",
                "minimum": 0,
                "maximum": 12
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
              "gap_pt": {
                "type": "number",
                "minimum": 0,
                "maximum": 72
              },
              "separator_color": {
                "type": "string",
                "pattern": "^#[0-9A-Fa-f]{6}$"
              },
              "separator_width_pt": {
                "type": "number",
                "minimum": 0,
                "maximum": 4
              },
              "rows": {
                "type": "array",
                "items": {
                  "type": "object",
                  "properties": {
                    "gap_pt": {
                      "type": "number",
                      "minimum": 0,
                      "maximum": 48
                    },
                    "regions": {
                      "type": "array",
                      "items": {
                        "type": "object",
                        "properties": {
                          "width_pct": {
                            "type": "number",
                            "minimum": 1,
                            "maximum": 100
                          },
                          "block_ids": {
                            "type": "array",
                            "items": {
                              "$ref": "#/components/schemas/Key"
                            },
                            "minItems": 1,
                            "maxItems": 128,
                            "uniqueItems": true
                          },
                          "background": {
                            "type": "string",
                            "pattern": "^#[0-9A-Fa-f]{6}$"
                          },
                          "padding_pt": {
                            "type": "number",
                            "minimum": 0,
                            "maximum": 32
                          },
                          "label": {
                            "type": "string",
                            "maxLength": 120
                          },
                          "label_style": {
                            "$ref": "#/components/schemas/Style"
                          },
                          "band": {
                            "type": "boolean"
                          },
                          "min_height_pt": {
                            "type": "number",
                            "minimum": 0,
                            "maximum": 700,
                            "description": "첫 지면에서 확보하는 최소 높이. 긴 내용은 계속 흐르고 후속 페이지에 빈 공간을 강제하지 않는다."
                          },
                          "border_color": {
                            "type": "string",
                            "pattern": "^#[0-9A-Fa-f]{6}$"
                          },
                          "left_rule_color": {
                            "type": "string",
                            "pattern": "^#[0-9A-Fa-f]{6}$"
                          },
                          "border_width_pt": {
                            "type": "number",
                            "minimum": 0,
                            "maximum": 4
                          },
                          "corner_radius_pt": {
                            "type": "number",
                            "minimum": 0,
                            "maximum": 32
                          },
                          "left_rule_width_pt": {
                            "type": "number",
                            "minimum": 0,
                            "maximum": 12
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
                          "flow": {
                            "type": "string",
                            "enum": [
                              "stack",
                              "inline"
                            ],
                            "default": "stack",
                            "description": "Inline composes declared fixed/field blocks in source order with natural wrapping. Their independent edit/fact roles remain; no tables, charts, images or repeats in an inline region."
                          },
                          "padding_x_pt": {
                            "type": "number",
                            "minimum": 0,
                            "maximum": 32,
                            "description": "Explicit horizontal region padding in points. Omitted uses padding_pt as before; padding_pt remains vertical padding. Does not modify table cell padding or fixed document ordering."
                          },
                          "inline_space_after_pt": {
                            "type": "number",
                            "minimum": 0,
                            "maximum": 36,
                            "description": "Optional terminal paragraph gap for flow=inline, in points. Overrides only the combined paragraph gap, which cannot be derived from individual inline segment margins. Default omission preserves the previous 5pt gap. Does not change fonts, leading or region padding."
                          },
                          "left_rule_height_pt": {
                            "type": "number",
                            "minimum": 1,
                            "maximum": 700,
                            "description": "선택적 좌측 강조선 높이(pt). 지정 시 본문 흐름과 독립적인 상단 기준 선을 그리며 영역 높이를 넘지 않는다. 미지정 시 기존 영역 전체 높이 선을 유지한다."
                          },
                          "left_rule_top_pt": {
                            "type": "number",
                            "minimum": 0,
                            "maximum": 700,
                            "description": "높이를 명시한 좌측 강조선의 영역 상단으로부터 거리(pt). 기본0. 본문이나 영역 크기를 변경하지 않는다. 높이 미지정 시 기존 전체 높이 선 정책을 따른다."
                          },
                          "stack_regions": {
                            "type": "array",
                            "minItems": 1,
                            "maxItems": 16,
                            "items": {
                              "$ref": "#/components/schemas/PrintStackRegion"
                            },
                            "description": "Optional independent child cards stacked inside this region. Parent block_ids must exactly equal child block IDs flattened in order. Empty conditional children reserve neither frame nor gap. Omitted preserves legacy region rendering."
                          },
                          "stack_gap_pt": {
                            "type": "number",
                            "minimum": 0,
                            "maximum": 80,
                            "description": "Vertical gap only between visible child cards; requires stack_regions. Default0. Does not set a page count or clip growing contents."
                          }
                        },
                        "required": [
                          "width_pct",
                          "block_ids"
                        ],
                        "additionalProperties": false
                      },
                      "minItems": 1,
                      "maxItems": 4
                    },
                    "space_before_pt": {
                      "type": "number",
                      "minimum": 0,
                      "maximum": 720,
                      "description": "행 앞 원본 여백의 포인트 수. 본문 높이는 데이터에 따라 늘어난다."
                    }
                  },
                  "required": [
                    "regions"
                  ],
                  "additionalProperties": false
                },
                "minItems": 1,
                "maxItems": 64,
                "description": "Optional per-repeat-item arrangement using declared child item IDs. Reuse ordinary report regions and natural page flow. Missing children do not reserve empty regions; undeclared/duplicate references are invalid. Omitted preserves sequential rendering."
              }
            },
            "additionalProperties": false
          },
          "maxProperties": 100,
          "description": "Source card container applied to each repeat item; minimum size grows with content and may split naturally. Role and values remain owned by the declared bindings."
        },
        "block_layouts": {
          "type": "object",
          "propertyNames": {
            "$ref": "#/components/schemas/Key"
          },
          "additionalProperties": {
            "type": "object",
            "properties": {
              "min_height_pt": {
                "type": "number",
                "minimum": 0,
                "maximum": 700
              }
            },
            "required": [
              "min_height_pt"
            ],
            "additionalProperties": false
          },
          "maxProperties": 500,
          "description": "Mandatory reserved source area for a fixed/field block. Content may grow and split; never positioned over a PDF image. Hidden audience blocks remove their layout metadata."
        },
        "page_number_style": {
          "type": "object",
          "properties": {
            "font_size_pt": {
              "type": "number",
              "minimum": 8,
              "maximum": 48
            },
            "foreground": {
              "type": "string",
              "pattern": "^#[0-9A-Fa-f]{6}$"
            },
            "bold": {
              "type": "boolean"
            }
          },
          "additionalProperties": false,
          "description": "Optional independent page-number font size, foreground and weight. Source/footer text styling remains independent. Omitted size/color inherit footer text; omitted bold preserves the legacy regular number font. Page-number location below the footer rule and two-digit format remain unchanged."
        },
        "header_right_block_ids": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Key"
          },
          "minItems": 1,
          "maxItems": 16,
          "uniqueItems": true,
          "description": "Readonly fixed/fact field blocks whose formatted values compose the right running-header text. May reference an existing body metadata field; never infers month/date from text. Page numbering remains in the footer."
        }
      },
      "required": [
        "version"
      ],
      "additionalProperties": false,
      "description": "등록한 원본 양식에서 검증한 서식. 현재 수신자에게 보이는 블록과 열만 참조한다. 행의 영역 폭 합은 100% 이내이고 블록 ID는 전체 영역에서 고유하다. 출력 영역의 가로·세로 본문 공간은 각각 100pt 이상이다. 콘텐츠·수식·원자료·편집 권한은 BoundBlock과 BoundCell이 결정한다."
    },
    "PrintStackRegion": {
      "type": "object",
      "properties": {
        "block_ids": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Key"
          },
          "minItems": 1,
          "maxItems": 128,
          "uniqueItems": true
        },
        "background": {
          "type": "string",
          "pattern": "^#[0-9A-Fa-f]{6}$"
        },
        "padding_pt": {
          "type": "number",
          "minimum": 0,
          "maximum": 32
        },
        "label": {
          "type": "string",
          "maxLength": 120
        },
        "label_style": {
          "$ref": "#/components/schemas/Style"
        },
        "band": {
          "type": "boolean"
        },
        "min_height_pt": {
          "type": "number",
          "minimum": 0,
          "maximum": 700,
          "description": "첫 지면에서 확보하는 최소 높이. 긴 내용은 계속 흐르고 후속 페이지에 빈 공간을 강제하지 않는다."
        },
        "border_color": {
          "type": "string",
          "pattern": "^#[0-9A-Fa-f]{6}$"
        },
        "left_rule_color": {
          "type": "string",
          "pattern": "^#[0-9A-Fa-f]{6}$"
        },
        "border_width_pt": {
          "type": "number",
          "minimum": 0,
          "maximum": 4
        },
        "corner_radius_pt": {
          "type": "number",
          "minimum": 0,
          "maximum": 32
        },
        "left_rule_width_pt": {
          "type": "number",
          "minimum": 0,
          "maximum": 12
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
        "padding_x_pt": {
          "type": "number",
          "minimum": 0,
          "maximum": 32,
          "description": "Explicit horizontal region padding in points. Omitted uses padding_pt as before; padding_pt remains vertical padding. Does not modify table cell padding or fixed document ordering."
        },
        "left_rule_height_pt": {
          "type": "number",
          "minimum": 1,
          "maximum": 700,
          "description": "선택적 좌측 강조선 높이(pt). 지정 시 본문 흐름과 독립적인 상단 기준 선을 그리며 영역 높이를 넘지 않는다. 미지정 시 기존 영역 전체 높이 선을 유지한다."
        },
        "left_rule_top_pt": {
          "type": "number",
          "minimum": 0,
          "maximum": 700,
          "description": "높이를 명시한 좌측 강조선의 영역 상단으로부터 거리(pt). 기본0. 본문이나 영역 크기를 변경하지 않는다. 높이 미지정 시 기존 전체 높이 선 정책을 따른다."
        }
      },
      "required": [
        "block_ids"
      ],
      "additionalProperties": false,
      "description": "One full-width child card inside an opt-in region stack. Reuses declared region framing/padding and natural content height. One level only; block order is explicit."
    },
    "LegacyReportBody": {
      "type": "object",
      "properties": {
        "sections": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/ReportSection"
          },
          "description": "보고서 항목 목록"
        },
        "followups": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/Followup"
          },
          "description": "후속 업무 목록"
        }
      },
      "additionalProperties": false,
      "required": [
        "sections",
        "followups"
      ],
      "description": "생성 및 편집용 보고서 JSON. 필수 양식/실제 후속 실행의 미확정 값은 승인 전 해소. 양식별 데이터 타입·필수 항목은 업무 시작 시 고정한 버전의 JSON Schema에서 검증한다."
    },
    "LegacyConfirmedReportBody": {
      "type": "object",
      "description": "승인 스냅샷에 고정하는 확정 JSON 구조. 공개 범위별 projection은 서버에서 수행.",
      "properties": {
        "sections": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/ReportSection"
          },
          "description": "확정 항목"
        },
        "followups": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/ConfirmedFollowup"
          },
          "description": "확정 후속 업무"
        }
      },
      "additionalProperties": false,
      "required": [
        "sections",
        "followups"
      ]
    },
    "LegacyEditDraft": {
      "type": "object",
      "properties": {
        "title": {
          "type": "string",
          "description": "실제 제목"
        },
        "body": {
          "$ref": "#/components/schemas/LegacyReportBody"
        },
        "delivery_config": {
          "$ref": "#/components/schemas/DeliveryConfig",
          "description": "수신·참조·첨부·출력·저장 구성"
        }
      },
      "additionalProperties": false,
      "required": [
        "title",
        "body",
        "delivery_config"
      ],
      "description": "미확정 편집 내용"
    },
    "ConfirmedTemplateDataV2": {
      "type": "object",
      "properties": {
        "body_format": {
          "const": "template_data_v2"
        },
        "data": {
          "$ref": "#/components/schemas/FlowContent"
        },
        "layout_patch": {
          "$ref": "#/components/schemas/LayoutPatch"
        },
        "followups": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/ConfirmedFollowup"
          },
          "maxItems": 100
        }
      },
      "required": [
        "body_format",
        "data",
        "layout_patch",
        "followups"
      ],
      "additionalProperties": false
    },
    "EditDraftV2": {
      "type": "object",
      "properties": {
        "title": {
          "type": "string",
          "description": "실제 제목"
        },
        "body": {
          "$ref": "#/components/schemas/EditableBodyV2"
        },
        "delivery_config": {
          "$ref": "#/components/schemas/DeliveryConfig",
          "description": "수신·참조·첨부·출력·저장 구성"
        }
      },
      "additionalProperties": false,
      "required": [
        "title",
        "body",
        "delivery_config"
      ],
      "description": "미확정 편집 내용"
    },
    "ClassificationPreviewInput": {
      "type": "object",
      "properties": {
        "target_classification": {
          "type": "string",
          "enum": [
            "L1",
            "L2",
            "L3"
          ],
          "description": "요청 대상 등급"
        },
        "owner_only_read": {
          "type": "boolean",
          "description": "L3 단일 열람 제한 사용 여부"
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
          ],
          "description": "개인 owner 또는 회사·조직에서 지정한 활성 단일 열람자"
        },
        "expected_policy_version": {
          "type": "integer",
          "format": "int64",
          "minimum": 1
        }
      },
      "additionalProperties": false,
      "required": [
        "target_classification",
        "expected_policy_version"
      ]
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
    },
    "SourceClassificationDefaultInput": {
      "type": "object",
      "properties": {
        "classification_default": {
          "anyOf": [
            {
              "type": "string",
              "enum": [
                "L1",
                "L2",
                "L3"
              ]
            },
            {
              "type": "null"
            }
          ]
        },
        "expected_policy_version": {
          "type": "integer",
          "format": "int64",
          "minimum": 1
        }
      },
      "additionalProperties": false,
      "required": [
        "classification_default",
        "expected_policy_version"
      ]
    },
    "SourceClassificationDefault": {
      "type": "object",
      "properties": {
        "source_id": {
          "type": "string",
          "format": "uuid"
        },
        "scope_type": {
          "type": "string",
          "enum": [
            "personal",
            "company",
            "organization"
          ]
        },
        "scope_id": {
          "type": "string",
          "format": "uuid"
        },
        "classification_default": {
          "anyOf": [
            {
              "type": "string",
              "enum": [
                "L1",
                "L2",
                "L3"
              ]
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
        "source_id",
        "scope_type",
        "scope_id",
        "classification_default",
        "policy_version"
      ]
    },
    "CompanyPcInputSourceDesignationInput": {
      "type": "object",
      "properties": {
        "source_id": {
          "type": "string",
          "format": "uuid",
          "description": "인증된 요청자 본인의 활성 PC 입력 source. 응답이나 회사 목록에 이 값을 반환하지 않는다."
        },
        "display_alias": {
          "type": "string",
          "minLength": 1,
          "maxLength": 80,
          "description": "회사에 표시할 owner 입력 별칭. 폴더명·경로·파일명·사용자/기기 ID·자격 증명에서 자동 생성하지 않는다."
        }
      },
      "required": [
        "source_id",
        "display_alias"
      ],
      "additionalProperties": false
    },
    "CompanyPcInputSourceRevokeInput": {
      "type": "object",
      "properties": {
        "expected_designation_version": {
          "type": "integer",
          "format": "int64",
          "minimum": 1,
          "description": "요청자가 읽은 현재 지정 버전. 불일치 시 409."
        }
      },
      "required": [
        "expected_designation_version"
      ],
      "additionalProperties": false
    },
    "CompanyPcInputSourceDefaultInput": {
      "type": "object",
      "properties": {
        "classification_default": {
          "anyOf": [
            {
              "type": "string",
              "enum": [
                "L1",
                "L2",
                "L3"
              ]
            },
            {
              "type": "null"
            }
          ],
          "description": "새 수집에 적용할 회사 기본값. null은 L2 unconfirmed이며 외부 AI·전달을 차단한다."
        },
        "expected_policy_version": {
          "type": "integer",
          "format": "int64",
          "minimum": 1,
          "description": "조회한 현재 회사 PC 기본값 정책 버전. 불일치 시 409."
        }
      },
      "required": [
        "classification_default",
        "expected_policy_version"
      ],
      "additionalProperties": false
    },
    "CompanyPcInputSource": {
      "type": "object",
      "properties": {
        "designation_id": {
          "type": "string",
          "format": "uuid",
          "description": "회사별 불투명 지정 식별자. source ID가 아니다."
        },
        "display_alias": {
          "type": "string",
          "minLength": 1,
          "maxLength": 80,
          "description": "개인 owner가 지정 시 직접 입력한 회사 표시 별칭."
        },
        "designation_status": {
          "type": "string",
          "enum": [
            "active",
            "revoked"
          ],
          "description": "company-scoped 개인 PC 지정 상태. 활성 목록에는 active만 포함한다."
        },
        "availability": {
          "type": "string",
          "enum": [
            "available",
            "unavailable"
          ],
          "description": "현재 source/device 권한을 검사한 일반 가용성. 구체적 경로·기기·연결 세부사항은 노출하지 않는다."
        },
        "classification_default": {
          "anyOf": [
            {
              "type": "string",
              "enum": [
                "L1",
                "L2",
                "L3"
              ]
            },
            {
              "type": "null"
            }
          ],
          "description": "새 수집에만 적용하는 default. null은 L2 unconfirmed."
        },
        "designation_version": {
          "type": "integer",
          "format": "int64",
          "minimum": 1,
          "description": "지정/철회 경합 검증용 버전."
        },
        "classification_policy_version": {
          "type": "integer",
          "format": "int64",
          "minimum": 1,
          "description": "default 변경 경합 검증용 버전."
        }
      },
      "required": [
        "designation_id",
        "display_alias",
        "designation_status",
        "availability",
        "classification_default",
        "designation_version",
        "classification_policy_version"
      ],
      "additionalProperties": false
    },
    "CompanyPcInputSourceList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/CompanyPcInputSource"
          }
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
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
    "ClassificationRequestInput": {
      "type": "object",
      "properties": {
        "target_classification": {
          "type": "string",
          "enum": [
            "L1",
            "L2",
            "L3"
          ],
          "description": "미확정 회사 문서의 현재 등급을 그대로 확인하는 요청도 허용한다. 확인 요청은 기존 독립 승인 전까지 현재 L2 unconfirmed 상태와 외부 AI·전달 차단을 유지한다."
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
        "expected_policy_version": {
          "type": "integer",
          "format": "int64",
          "minimum": 1
        },
        "owner_confirmation": {
          "type": "boolean",
          "description": "개인 전용 preview의 change_mode=owner_confirmation일 때 owner가 명시적으로 true를 보내 본인 확인한다. 다른 change_mode에서 true는 허용하지 않는다."
        },
        "reason": {
          "type": "string",
          "minLength": 1,
          "maxLength": 1000
        }
      },
      "required": [
        "target_classification",
        "expected_policy_version",
        "reason"
      ],
      "additionalProperties": false
    },
    "ClassificationDecisionInput": {
      "type": "object",
      "properties": {
        "decision": {
          "type": "string",
          "enum": [
            "approve",
            "reject"
          ]
        },
        "reason": {
          "type": "string",
          "minLength": 1,
          "maxLength": 1000
        },
        "expected_policy_version": {
          "type": "integer",
          "format": "int64",
          "minimum": 1
        }
      },
      "additionalProperties": false,
      "required": [
        "decision",
        "reason",
        "expected_policy_version"
      ]
    },
    "ClassificationPreview": {
      "type": "object",
      "properties": {
        "change_mode": {
          "type": "string",
          "enum": [
            "owner_confirmation",
            "independent_review",
            "unavailable"
          ],
          "description": "서버 판정 경로. 공유 개인 자료는 자료 자체에 고정된 기존 독립 검토 배정만 재사용하며 요청·결정 시점의 활성 계정·현재 열람 권한·독립성을 확인한다. 일반 열람 grant로 승인자를 추론하거나 연결 보고서 검토자를 원본에 승격하지 않는다. 배정·후보·자원 연결이 없거나 모호·변경되면 unavailable"
        },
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
          "format": "int64"
        },
        "affected_report_count": {
          "type": "integer",
          "minimum": 0
        },
        "access_loss_user_count": {
          "type": "integer",
          "minimum": 0
        },
        "decision_due_at": {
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
      "additionalProperties": false,
      "required": [
        "change_mode",
        "current_classification",
        "effective_classification",
        "owner_only_read",
        "sole_viewer_user_id",
        "policy_version",
        "affected_report_count",
        "access_loss_user_count",
        "decision_due_at"
      ]
    },
    "ClassificationRequest": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid"
        },
        "resource_type": {
          "type": "string",
          "enum": [
            "document",
            "report"
          ]
        },
        "resource_id": {
          "type": "string",
          "format": "uuid"
        },
        "requested_classification": {
          "type": "string",
          "enum": [
            "L1",
            "L2",
            "L3"
          ]
        },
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
        "status": {
          "type": "string",
          "enum": [
            "pending",
            "approved",
            "rejected",
            "expired",
            "owner_confirmed"
          ]
        },
        "resource_title": {
          "description": "현재 열람 가능한 문서명 또는 보고서 최신 버전 제목",
          "oneOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ]
        },
        "requester_name": {
          "description": "등급 변경 요청자의 닉네임 또는 표시 이름",
          "oneOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ]
        },
        "request_reason": {
          "description": "요청자가 제출한 등급 변경 사유",
          "type": "string"
        },
        "can_decide": {
          "type": "boolean",
          "readOnly": true,
          "description": "현재 인증된 호출자가 이 요청을 결정할 수 있는지 서버가 계산한다. true는 pending 독립 승인 요청의 활성 독립 승인자이거나 회사 PC 미확정 문서 pending 요청의 해당 회사 활성 관리자 또는 기존 등급 관리 권한자이고, 현재 관리 범위·열람 권한·독립성을 확인했으며 요청자 본인이 아님을 뜻한다. 나머지 상태·요청자 본인·권한 회수·범위 불일치·정책 충돌이면 false다. UI 표시용이며 결정 API가 실제 권한을 다시 검사한다."
        },
        "policy_version": {
          "type": "integer",
          "format": "int64"
        },
        "decision_due_at": {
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
        "effective_at": {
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
      "additionalProperties": false,
      "required": [
        "id",
        "resource_type",
        "resource_id",
        "requested_classification",
        "current_classification",
        "effective_classification",
        "status",
        "can_decide",
        "policy_version",
        "decision_due_at",
        "effective_at"
      ]
    },
    "ClassificationRequestList": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "items": {
            "$ref": "#/components/schemas/ClassificationRequest"
          }
        },
        "next_cursor": {
          "anyOf": [
            {
              "type": "string"
            },
            {
              "type": "null"
            }
          ]
        }
      },
      "additionalProperties": false,
      "required": [
        "items",
        "next_cursor"
      ]
    }
  }
};
