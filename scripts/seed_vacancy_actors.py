"""Provision identities exclusively for a verified local vacancy E2E run."""

import json
import re
import sys
from uuid import uuid4

from app.core.config import Config
from app.modules.settings.service import initialize
from app.platform.database.store import UnitOfWork, create_engine


def main():
    config = Config()
    run_id = sys.argv[1]
    if (
        config.app_env != "test"
        or config.test_run_id != run_id
        or not re.fullmatch(r"haejwo-e2e-[a-z0-9]{12,32}", run_id)
    ):
        raise SystemExit("격리 시험 실행과 일치하지 않습니다.")
    nonce = uuid4().hex
    addresses = {}
    engine = create_engine(config.database_url)
    try:
        with engine.begin() as connection:
            store = UnitOfWork(connection)
            for role, label in (
                ("owner", "공석 시험 관리자"),
                ("reader", "공석 시험 작성자"),
                ("active", "활성 회사 시험 관리자"),
            ):
                identity = f"vacancy-{role}-{nonce}"
                email = f"{identity}@example.test"
                row = store.add(
                    "users", google_sub=identity, email=email,
                    display_name=label, status="active", state_version=1,
                )
                initialize(store, row["id"])
                addresses[role] = email
    finally:
        engine.dispose()
    print(json.dumps(addresses))


if __name__ == "__main__":
    main()
