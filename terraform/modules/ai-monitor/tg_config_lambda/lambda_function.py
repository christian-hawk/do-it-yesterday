import os
import time
import boto3


def _collect_task_ips(task):
    """Return private IPv4 addresses from awsvpc attachments on the task."""
    ips = []
    for attachment in task.get("attachments", []):
        if attachment.get("type") != "ElasticNetworkInterface":
            continue
        details = {d.get("name"): d.get("value") for d in attachment.get("details", [])}
        ip = details.get("privateIPv4Address")
        if ip:
            ips.append(ip)
    return ips


def lambda_handler(event, context):
    task_definition_arn = os.environ["TASK_DEFINITION_ARN"]
    target_group_arn = os.environ["TARGET_GROUP_ARN"]
    cluster_arn = os.environ.get("ECS_CLUSTER_ARN")
    container_port = int(os.environ.get("CONTAINER_PORT", "80"))
    wait_seconds = int(os.environ.get("WAIT_SECONDS", "30"))

    if not cluster_arn:
        raise ValueError("ECS_CLUSTER_ARN environment variable is required")

    ecs = boto3.client("ecs")
    elbv2 = boto3.client("elbv2")

    family = task_definition_arn.split("/")[-1].split(":")[0]
    task_arns = []

    if wait_seconds > 0:
        print(f"Waiting {wait_seconds}s for tasks to start before discovery")
        time.sleep(wait_seconds)

    paginator = ecs.get_paginator("list_tasks")
    for page in paginator.paginate(cluster=cluster_arn, family=family, desiredStatus="RUNNING"):
        task_arns.extend(page.get("taskArns", []))

    if not task_arns:
        print(f"No running tasks found for family '{family}' in cluster '{cluster_arn}'")
        return {"registered": 0}

    described = ecs.describe_tasks(cluster=cluster_arn, tasks=task_arns)
    targets = []

    for task in described.get("tasks", []):
        for ip in _collect_task_ips(task):
            targets.append({"Id": ip, "Port": container_port})

    if not targets:
        print("No targets discovered to register")
        return {"registered": 0}

    elbv2.register_targets(TargetGroupArn=target_group_arn, Targets=targets)
    print(f"Registered {len(targets)} targets to {target_group_arn}")

    return {
        "registered": len(targets),
        "target_group_arn": target_group_arn,
        "task_definition": task_definition_arn,
    }
