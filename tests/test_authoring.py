import asyncio
import json

import pytest
from pydantic import ValidationError

from compiler.authoring import OPERATIONS, Brief, Mock, OpenAI, Reply, propose

ORIGINAL = {
    "origin": "author-original",
    "license": "CC-BY-4.0",
    "ai_processing": True,
    "objective": "Compare velocity at an instant",
    "course": "phys121",
}


@pytest.mark.parametrize("course", OPERATIONS)
def test_mock_drafts_are_review_only(course):
    brief = Brief(**{**ORIGINAL, "course": course})
    result = asyncio.run(propose(brief, Mock()))
    assert result["status"] == "pending-human-review"
    assert result["estimated_usd"] == "0"
    assert [p["operation"] for p in result["draft"]["parts"]] == list(
        OPERATIONS[course]
    )


@pytest.mark.parametrize(
    "change",
    [
        {"origin": "exam"},
        {"license": "unknown"},
        {"attachment": "x"},
        {"course": "invented"},
        {"ai_processing": 1},
    ],
)
def test_brief_rejects_unapproved_metadata(change):
    with pytest.raises(ValidationError):
        Brief(**{**ORIGINAL, **change})


def test_processing_requires_permission():
    class NoCall(Mock):
        async def complete(self, brief):
            pytest.fail("Provider must not run")

    with pytest.raises(ValueError, match="approval"):
        asyncio.run(propose(Brief(**{**ORIGINAL, "ai_processing": False}), NoCall()))


@pytest.mark.parametrize(
    "failure", ["refusal", "extra_key", "bad_operation", "omitted", "malformed"]
)
def test_invalid_outputs_preserve_cost_but_no_draft(failure):
    class Bad(OpenAI):
        async def complete(self, brief):
            raw = json.loads((await Mock().complete(brief)).content)
            if failure == "extra_key":
                raw["answer"] = "wrong"
            if failure == "bad_operation":
                raw["parts"][0]["operation"] = "run"
            if failure == "omitted":
                raw["parts"].pop()
            content = {"refusal": None, "malformed": "?"}.get(failure, json.dumps(raw))
            return Reply(content, 8000, 2000)

    result = asyncio.run(propose(Brief(**ORIGINAL), Bad()))
    assert result["status"] == "rejected" and "draft" not in result
    assert result["estimated_usd"] == "0.006"


@pytest.mark.parametrize(
    "finish,refusal", [("stop", None), ("length", None), ("stop", "refused")]
)
def test_adapter_without_network(monkeypatch, finish, refusal):
    brief = Brief(**ORIGINAL)
    raw = asyncio.run(Mock().complete(brief)).content

    class Local:
        status = 200

        def __init__(self, hostname, timeout):
            assert hostname == "api.openai.com"

        def request(self, method, path, body, headers):
            assert method == "POST" and path == "/v1/chat/completions"
            assert headers["Authorization"] == "Bearer dummy"
            envelope = json.loads(body)
            assert not envelope["store"]
            assert envelope["response_format"]["json_schema"]["strict"]

        def getresponse(self):
            return self

        def read(self, limit):
            return json.dumps(
                {
                    "usage": {"prompt_tokens": 10, "completion_tokens": 20},
                    "choices": [
                        {
                            "finish_reason": finish,
                            "message": {"refusal": refusal, "content": raw},
                        }
                    ],
                }
            ).encode()

        def close(self):
            pass

    monkeypatch.setattr("compiler.authoring.http.client.HTTPSConnection", Local)
    monkeypatch.setenv("OPENAI_API_KEY", "dummy")
    result = asyncio.run(propose(brief, OpenAI()))
    assert ("draft" in result) == (finish == "stop" and not refusal)
