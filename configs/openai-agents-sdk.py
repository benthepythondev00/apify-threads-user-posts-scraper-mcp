"""Connect OpenAI Agents SDK to the local Threads Scraper MCP stdio server."""
import asyncio
import os
from agents import Agent, Runner
from agents.mcp import MCPServerStdio


async def main() -> None:
    token = os.environ["APIFY_TOKEN"]
    async with MCPServerStdio(
        params={
            "command": "node",
            "args": ["/ABSOLUTE/PATH/TO/apify-threads-user-posts-scraper-mcp/src/server.mjs"],
            "env": {"APIFY_TOKEN": token},
        }
    ) as server:
        agent = Agent(
            name="Threads Social Analyst",
            instructions="Use the Threads Scraper MCP tools to inspect public Meta Threads posts, profiles, replies, and reposts.",
            mcp_servers=[server],
        )
        result = await Runner.run(
            agent,
            "Summarize the 5 newest public Threads posts for @natgeo and list the top post by likes with its URL.",
        )
        print(result.final_output)


if __name__ == "__main__":
    asyncio.run(main())
