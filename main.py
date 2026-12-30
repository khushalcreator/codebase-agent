import argparse
import json
import sys

from rich.console import Console
from rich.markdown import Markdown
from rich.panel import Panel
from rich.table import Table

from agent import get_model_name, run_agent


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Inspect a local codebase using an autonomous tool-calling Gemini agent."
    )
    parser.add_argument("--repo", required=True, help="Path to the target repository folder.")
    parser.add_argument("--query", required=True, help="Architecture or debugging question.")
    parser.add_argument(
        "--max-steps",
        type=int,
        default=6,
        help="Maximum number of tool-calling steps (default: 6).",
    )
    args = parser.parse_args()

    console = Console()
    console.print(
        Panel(
            f"[bold]Repository:[/bold] {args.repo}\n"
            f"[bold]Model:[/bold] {get_model_name()}\n"
            f"[bold]Query:[/bold] {args.query}",
            title="Codebase Agent",
            border_style="cyan",
        )
    )

    try:
        with console.status("[bold cyan]Running Observe -> Think -> Act loop..."):
            result = run_agent(
                repo_path=args.repo,
                query=args.query,
                max_steps=args.max_steps,
            )
    except Exception as exc:
        console.print(f"[bold red]Error:[/bold red] {exc}")
        return 1

    trace_table = Table(title="Tool-Call Trace", show_lines=True)
    trace_table.add_column("#", style="dim", width=4)
    trace_table.add_column("Tool", style="cyan bold")
    trace_table.add_column("Arguments", style="yellow")
    trace_table.add_column("Duration (ms)", justify="right", style="green")
    trace_table.add_column("Result Preview")

    for index, step in enumerate(result.steps, start=1):
        trace_table.add_row(
            str(index),
            step.tool_name,
            json.dumps(step.arguments, ensure_ascii=False),
            f"{step.duration_ms:.2f}",
            step.result_preview,
        )

    console.print(trace_table)
    console.print(Panel(Markdown(result.answer), title="Cited Answer", border_style="green"))

    if result.citations:
        citation_text = ", ".join(
            f"{item.file_path}:{item.line_number}" for item in result.citations
        )
        console.print(f"[bold]Citations:[/bold] {citation_text}")

    console.print(
        f"[dim]Steps: {len(result.steps)} | Latency: {result.total_latency_ms:.2f} ms | "
        f"Tokens: {result.total_tokens} | Model: {result.model}[/dim]"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
